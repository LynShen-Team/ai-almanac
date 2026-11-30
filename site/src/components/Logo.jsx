// Real provider marks from @lobehub/icons-static-svg (site/icons/LICENSE.md), loaded as cached files.
// One-colour marks are drawn in black and turned light in the dark theme by CSS.
const MONO = new Set(['anthropic', 'openai', 'xai', 'moonshot', 'xiaomi', 'ai21', 'reka', 'liquid', 'inception', 'groq', 'openrouter']);
const COLOUR = new Set([
  'google', 'mistral', 'deepseek', 'alibaba', 'bytedance', 'zhipu', 'minimax', 'stepfun',
  'tencent', 'baidu', 'meituan', 'ant', 'iflytek', 'sensetime', 'baichuan', 'cohere', 'amazon', 'perplexity', 'meta', 'upstage',
  'amazon-bedrock', 'google-vertex', 'azure', 'siliconflow', 'together', 'fireworks', 'deepinfra', 'huawei-cloud',
  'volcengine-ark', 'aliyun-bailian', 'tencent-cloud', 'baidu-qianfan',
]);

export default function Logo({ id, base, size = 18 }) {
  if (!MONO.has(id) && !COLOUR.has(id)) return <span className="logo" style={{ width: size, height: size }} />;
  return (
    <img
      className={`logo${MONO.has(id) ? ' logo--mono' : ''}`}
      src={`${base}icons/${id}.svg`}
      alt=""
      width={size}
      height={size}
      decoding="async"
    />
  );
}
