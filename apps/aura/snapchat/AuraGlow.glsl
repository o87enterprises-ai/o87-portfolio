// Aura glow. Paste into a Code Node in the Material Editor.
input_texture_2d Mask;   // person segmentation: white = person
input_float Bass;
input_float Mids;
input_float Highs;
input_float BeatAge;     // seconds since the last beat
output_vec4 Result;

const float ASPECT = 0.5625; // 9:16 screen

// Share of a circle around uv that lands on the person: a soft outline of any width.
float around(vec2 uv, float radius)
{
    float total = 0.0;
    for (int i = 0; i < 12; i++)
    {
        float a = float(i) * 0.5236;
        total += Mask.sample(uv + vec2(cos(a), sin(a) * ASPECT) * radius).r;
        // A second, tighter circle turned half a step smooths out banding.
        total += Mask.sample(uv + vec2(cos(a + 0.2618), sin(a + 0.2618) * ASPECT) * radius * 0.6).r;
    }
    return clamp(total / 24.0 * 3.0, 0.0, 1.0);
}

void main()
{
    vec2 uv = system.getSurfaceUVCoord0();
    float outside = 1.0 - Mask.sample(uv).r;

    // Cyan hugs the body, violet sits outside it, pink reaches furthest.
    float cyan = around(uv, 0.012 + 0.010 * Highs) * (0.35 + 0.65 * Highs);
    float violet = around(uv, 0.030 + 0.020 * Mids) * (0.35 + 0.65 * Mids);
    float pink = around(uv, 0.055 + 0.040 * Bass) * (0.35 + 0.65 * Bass);

    vec3 color = vec3(1.0, 0.24, 0.65) * pink;
    color = mix(color, vec3(0.55, 0.36, 1.0), violet);
    color = mix(color, vec3(0.24, 0.94, 1.0), cyan);
    float alpha = max(max(pink, violet), cyan) * outside;

    // Beat ring.
    float t = BeatAge / 0.9;
    if (t < 1.0)
    {
        vec2 p = (uv - 0.5) * vec2(1.0, 1.0 / ASPECT);
        float ring = smoothstep(0.03 * (1.0 - t), 0.0, abs(length(p) - (0.3 + t))) * (1.0 - t) * 0.6;
        color = mix(color, vec3(1.0, 0.24, 0.65), ring / max(ring + alpha, 0.001));
        alpha = max(alpha, ring);
    }

    Result = vec4(color, alpha);
}
