// Static lesson-generation policy used by the browser controller.
//
// Keeping copy and option descriptions here gives app.js a small, explicit
// runtime configuration boundary. Backend payloads and DOM contracts remain in
// app.js; this file only describes what the controls mean to a user.
window.P2L_UI_CONFIG = Object.freeze({
    explanationModeDescriptions: Object.freeze({
        general: 'Balanced explanation using the strongest structure for the topic.',
        conceptual_intuition: 'Builds meaning from a concrete visual model before formal notation.',
        worked_example: 'Solves one coherent problem with every reasoning and calculation step visible.',
        derivation_visual_proof: 'Builds the result from assumptions so each implication is visually justified.',
        graphical_exploration: 'Uses accurate axes, parameters and graph transformations as the main explanation.',
        exam_technique: 'Emphasizes command words, method choice, mark-earning working, checks and common traps.',
        misconception_repair: 'Shows a plausible wrong step, diagnoses it and transforms it into the correct model.',
        revision_recap: 'Prioritizes recognition cues, essential results, one compact example and common traps.'
    }),
    hybridModeDescription: 'Flash-Lite handles fast stages while Gemini 3.6 directs and builds the most visually demanding scenes.',
    modelDescriptions: Object.freeze({
        deepgem: 'DeepGem: Gemini 3.5 Flash-Lite directs the storyboard; DeepSeek V4 Flash uses high reasoning for 2D and max reasoning for 2.5D/3D scenes.',
        hybrid: 'Flash-Lite handles fast stages while Gemini 3.6 directs and builds the most visually demanding scenes.',
        'gemini-3.5-flash-lite': 'Fastest Gemini option. Uses Flash-Lite for every generation stage.',
        'gemini-3.6-flash': 'Uses Gemini 3.6 for every stage, prioritizing reasoning and visual ambition.',
        auto: 'Chooses the first available configured provider automatically.',
        claude: 'Uses Claude Sonnet for every stage.',
        'deephybrid-pro': 'DeepSeek v4 Hybrid: DeepSeek v4 (0731) High handles fast 2D scenes, while DeepSeek v4 (0731) Max handles 2.5D & 3D visual scenes.',
        'deepseek-v4-low': 'DeepSeek v4 (0731) Low: Fast generation for simple lessons & basic diagrams.',
        'deepseek-v4-high': 'DeepSeek v4 (0731) High: High quality animation code generation for full lessons.',
        'deepseek-v4-xhigh': 'DeepSeek v4 (0731) XHigh: Extra high visual precision & camera choreography.',
        'deepseek-v4-max': 'DeepSeek v4 (0731) Max: Maximum visual intelligence, 3D geometry & spatial reasoning.',
        openai: 'Uses OpenAI GPT-4o / Luna for every stage.'
    })
});
