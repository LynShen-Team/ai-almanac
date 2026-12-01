// almanac-push sends AI Almanac change events (new models, price changes, retirements, major outages,
// livestreams) to group bots and channels: Feishu, DingTalk, WeCom, Telegram, Discord and any webhook.
//
// It reads the site's change feed, keeps subscriptions in a local SQLite file, and serves a small API
// for the subscribe page. All settings come from environment variables; see README.md.
package main

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type Config struct {
	Listen            string
	DB                string
	Key               []byte
	Feed              string
	FeedInterval      time.Duration
	MaxAge            time.Duration
	BaseURL           string
	ChangesURL        string
	MaxSubs           int
	PerIPHourly       int
	GlobalHourly      int
	TelegramToken     string
	TelegramBotName   string
	PublicChat        string
	PublicLang        string
	PublicChannelLink string
}

func env(k, def string) string {
	if v := strings.TrimSpace(os.Getenv(k)); v != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if n, err := strconv.Atoi(env(k, "")); err == nil && n > 0 {
		return n
	}
	return def
}

func envDur(k string, def time.Duration) time.Duration {
	if d, err := time.ParseDuration(env(k, "")); err == nil && d > 0 {
		return d
	}
	return def
}

func decodeKey(s string) ([]byte, error) {
	s = strings.TrimSpace(s)
	if b, err := hex.DecodeString(s); err == nil && len(b) >= 32 {
		return b, nil
	}
	if b, err := base64.StdEncoding.DecodeString(s); err == nil && len(b) >= 32 {
		return b, nil
	}
	return nil, errors.New("PUSH_KEY must be 32+ bytes, hex or base64 (make one with: almanac-push keygen)")
}

func loadConfig() (Config, error) {
	c := Config{
		Listen:            env("PUSH_LISTEN", "127.0.0.1:8796"),
		DB:                env("PUSH_DB", "push.db"),
		Feed:              env("PUSH_FEED", "https://loop.firmiana.si/push/v1/events.json"),
		FeedInterval:      envDur("PUSH_FEED_INTERVAL", 5*time.Minute),
		MaxAge:            envDur("PUSH_MAX_AGE", 72*time.Hour),
		BaseURL:           strings.TrimRight(env("PUSH_BASE_URL", "https://loop.firmiana.si"), "/"),
		MaxSubs:           envInt("PUSH_MAX_SUBS", 5000),
		PerIPHourly:       envInt("PUSH_IP_HOURLY", 5),
		GlobalHourly:      envInt("PUSH_GLOBAL_HOURLY", 300),
		TelegramToken:     env("PUSH_TELEGRAM_TOKEN", ""),
		TelegramBotName:   env("PUSH_TELEGRAM_BOT", ""),
		PublicChat:        env("PUSH_PUBLIC_TELEGRAM_CHAT", ""),
		PublicLang:        env("PUSH_PUBLIC_LANG", "zh"),
		PublicChannelLink: env("PUSH_PUBLIC_TELEGRAM_LINK", ""),
	}
	c.ChangesURL = strings.TrimRight(env("PUSH_CHANGES_URL", c.BaseURL+"/push"), "/") + "/"
	keyText := os.Getenv("PUSH_KEY")
	if f := env("PUSH_KEY_FILE", ""); f != "" {
		b, err := os.ReadFile(f)
		if err != nil {
			return c, fmt.Errorf("PUSH_KEY_FILE: %w", err)
		}
		keyText = string(b)
	}
	k, err := decodeKey(keyText)
	if err != nil {
		return c, err
	}
	c.Key = k
	if c.PublicChat != "" && c.TelegramToken == "" {
		return c, errors.New("PUSH_PUBLIC_TELEGRAM_CHAT needs PUSH_TELEGRAM_TOKEN")
	}
	return c, nil
}

// ensurePublic makes the public Telegram channel a subscription to every event type.
func ensurePublic(st *Store, cfg Config) (int64, error) {
	if cfg.PublicChat == "" {
		return -1, nil
	}
	t := Target{Kind: KindTelegram, ChatID: cfg.PublicChat}
	key, err := t.normalize()
	if err != nil {
		return 0, fmt.Errorf("PUSH_PUBLIC_TELEGRAM_CHAT: %w", err)
	}
	key = "public:" + key
	lang := "en"
	if cfg.PublicLang == "zh" {
		lang = "zh"
	}
	id, err := st.Upsert(key, Sub{Target: t, Types: AllTypes, Lang: lang}, randToken(24), time.Now())
	if errors.Is(err, ErrExists) {
		return st.SubIDByTarget(key)
	}
	return id, err
}

func main() {
	log.SetFlags(0) // journald adds the time
	if len(os.Args) > 1 && os.Args[1] == "keygen" {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		fmt.Println(hex.EncodeToString(b))
		return
	}
	cfg, err := loadConfig()
	if err != nil {
		log.Fatal(err)
	}
	st, err := OpenStore(cfg.DB, cfg.Key)
	if err != nil {
		log.Fatal(err)
	}
	defer st.Close()
	sender := &Sender{Client: newHTTPClient(false), TelegramToken: cfg.TelegramToken}
	w := NewWorker(st, sender, cfg)
	if w.PublicSubID, err = ensurePublic(st, cfg); err != nil {
		log.Fatal(err)
	}
	api := NewAPI(st, sender, w, cfg)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	go w.RunFeed(ctx)
	go w.RunDispatch(ctx)

	srv := &http.Server{
		Addr:              cfg.Listen,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      40 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	go func() {
		<-ctx.Done()
		sctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(sctx)
	}()
	log.Printf("almanac-push listening on %s, feed %s every %s", cfg.Listen, cfg.Feed, cfg.FeedInterval)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
	w.waitIdle()
}
