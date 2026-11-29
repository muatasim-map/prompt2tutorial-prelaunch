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
    hybridModeDescription: 'One model writes the script and storyboard; another writes the Manim scene code.',
    modelDescriptions: Object.freeze({
        'flash-lite-medium': 'Fast and cheap. Gemini 3.5 Flash Lite with medium thinking runs every stage.',
        'flash-lite-high': 'Gemini 3.5 Flash Lite with high thinking on every stage. Slower than medium.',
        'sol-low': 'GPT-6.2 Sol with low reasoning runs every stage.',
        'terra-low': 'GPT-6.1 Terra with low reasoning runs every stage.',
        'luna-low': 'GPT-6 Luna with low reasoning runs every stage.',
        'luna-medium': 'GPT-6 Luna with medium reasoning runs every stage.',
        hybrid: 'One model writes the script and storyboard; another writes the Manim scene code.'
    })
});
