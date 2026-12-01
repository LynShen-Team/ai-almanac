# capabilities/data/<provider>.yaml

One file per provider. Only facts stated in the provider's own documentation. Every value is a "cell":

    { v: <value>, src: <official URL where this exact fact is stated>, note: <optional short English note> }

A cell you could not confirm on an official page is left out entirely (do not write null, do not guess).
Add the field name to `unverified:` at that level instead.

```yaml
id: openai                      # lowercase id; reuse ids from prices/data/providers where they exist
name: OpenAI
checked_at: 2026-12-02
docs: https://platform.openai.com/docs   # main API docs URL

api:                            # provider-level API features
  openai_compatible: { v: true, src: ... }      # accepts OpenAI Chat Completions format (native or documented compat endpoint)
  anthropic_compatible: { v: false, src: ... }  # documented Anthropic Messages-compatible endpoint
  batch_api: { v: true, src: ..., note: "50% off, 24 h window" }
  streaming: { v: true, src: ... }
  prompt_caching: { v: auto, src: ... }         # one of: auto | explicit | both | none
  structured_output: { v: json_schema, src: ... } # one of: json_schema | json_mode | none

data_policy:
  trains_on_api_data: { v: false, src: ..., note: "unless you opt in" }   # default for API traffic
  retention_days: { v: 30, src: ..., note: "abuse monitoring logs" }      # number, or a short string if not a number
  zdr: { v: on_request, src: ... }              # one of: yes | on_request | no
  unverified: []

rate_limits:                    # one entry per published tier; omit the section if limits are not published
  source: https://...           # page with the table
  unit_note: "per model"        # optional
  tiers:
    - tier: "Tier 1"
      qualification: "$5 paid"  # optional, short
      limits:
        - model: gpt-5          # model id, or "*" if the limit is the same for all models
          rpm: 500
          tpm: 500000           # input+output unless noted; use itpm/otpm instead if the docs split them
          rpd: null             # omit fields the docs do not give
          note: optional

models:                         # current flagship + main models only (about 3-8 per provider), not every snapshot
  - id: gpt-5                   # the API model id
    name: GPT-5
    src: https://...            # model page
    context_window: { v: 400000, src: ... }
    max_output_tokens: { v: 128000, src: ... }
    knowledge_cutoff: { v: "2024-09-30", src: ... }   # "YYYY-MM" or "YYYY-MM-DD" as stated
    tools: { v: true, src: ... }
    structured_output: { v: json_schema, src: ... }
    vision: { v: true, src: ... }        # image input
    audio_in: { v: false, src: ... }
    audio_out: { v: false, src: ... }
    prompt_caching: { v: true, src: ... }
    batch: { v: true, src: ... }
    streaming: { v: true, src: ... }
    reasoning: { v: true, src: ... }     # has a thinking/reasoning mode
    unverified: [audio_out]
```
