// API Configuration
const API_BASE_URL = window.location.origin;

// DOM Elements
const videoForm = document.getElementById('video-form');
const topicInput = document.getElementById('topic-input');
const llmSelect = document.getElementById('llm-select');
const durationSelect = document.getElementById('duration-select');
const explanationModeSelect = document.getElementById('explanation-mode-select');
const curriculumProfileSelect = document.getElementById('curriculum-profile-select');
const languageSelect = document.getElementById('language-select');
const lessonDirectionSummary = document.getElementById('lesson-direction-summary');
const ttsToggle = document.getElementById('tts-toggle');
const generateBtn = document.getElementById('generate-btn');
const progressSection = document.getElementById('progress-section');
const resultSection = document.getElementById('result-section');
const progressFill = document.getElementById('progress-fill');
const progressLog = document.getElementById('progress-log');
const resultVideo = document.getElementById('result-video');
const downloadBtn = document.getElementById('download-btn');
const charCounter = document.getElementById('char-counter');
const generationActionDetail = document.getElementById('generation-action-detail');
const ttsStatusLabel = document.getElementById('tts-status-label');

// Live character counter & Enter hotkey submit
if (topicInput && charCounter) {
    const updateCharCount = () => {
        const len = topicInput.value.length;
        const max = 2000;
        charCounter.textContent = `${len} / ${max}`;
        charCounter.classList.remove('near-limit', 'at-limit');
        if (len >= max) {
            charCounter.classList.add('at-limit');
        } else if (len >= 200) {
            charCounter.classList.add('near-limit');
        }
    };
    
    topicInput.addEventListener('input', updateCharCount);
    updateCharCount();

    topicInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (videoForm) videoForm.requestSubmit();
        }
    });
}

// Preset topic chips. Delegated from the container so the list stays declarative
// in the markup.
//
// Assigning `.value` does not fire an `input` event, so this dispatches one:
// without it the character counter kept reporting "0 / 250" after a chip had
// filled the field with 45 characters. Any future listener on the topic field
// gets the same notification for free.
if (topicInput) {
    const presetChips = document.querySelector('.preset-chips');
    if (presetChips) {
        presetChips.addEventListener('click', (e) => {
            const chip = e.target.closest('.chip-btn');
            if (!chip) return;
            const topic = chip.dataset.topic;
            if (!topic) return;

            topicInput.value = topic;
            topicInput.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelectorAll('.chip-btn').forEach((button) => {
                const selected = button === chip;
                button.classList.toggle('is-selected', selected);
                button.setAttribute('aria-pressed', String(selected));
            });
            topicInput.focus();

            topicInput.classList.add('pulse-input');
            setTimeout(() => topicInput.classList.remove('pulse-input'), 600);
        });
    }
}

// Advanced TTS Elements
const advancedToggle = document.getElementById('advanced-toggle');
const advancedAccordion = document.getElementById('advanced-accordion');
const ttsProviderSelect = document.getElementById('tts-provider-select');
const ttsVoiceSelect = document.getElementById('tts-voice-select');
const ttsRateRange = document.getElementById('tts-rate-range');
const ttsRateValue = document.getElementById('tts-rate-value');
const bypassCacheCheckbox = document.getElementById('bypass-cache-checkbox');
const bypassSceneCacheCheckbox = document.getElementById('bypass-scene-cache-checkbox');

const LANGUAGE_VOICES = Object.freeze({
    en: 'en-US-AndrewMultilingualNeural',
    ar: 'ar-SA-HamedNeural',
    ta: 'ta-IN-ValluvarNeural',
    es: 'es-MX-JorgeNeural',
    fr: 'fr-FR-HenriNeural'
});

const VOICE_LANGUAGES = Object.freeze(Object.fromEntries(
    Object.entries(LANGUAGE_VOICES).map(([language, voice]) => [voice, language])
));

function applyLessonLanguage() {
    const language = languageSelect ? languageSelect.value : 'en';
    const voice = LANGUAGE_VOICES[language] || LANGUAGE_VOICES.en;
    if (ttsVoiceSelect) {
        ttsVoiceSelect.value = voice;
        ttsVoiceSelect.dispatchEvent(new Event('p2l:valuechange'));
    }
    document.documentElement.lang = language;
    document.documentElement.dataset.lessonLanguage = language;
    document.documentElement.dataset.lessonDirection = language === 'ar' ? 'rtl' : 'ltr';
}

if (languageSelect) {
    languageSelect.addEventListener('change', () => {
        applyLessonLanguage();
        updateReviewStats();
    });
}

// The lesson language is authoritative for narration. If a user chooses a
// voice directly, move the language selector with it so scripts, captions,
// labels, and TTS cannot silently diverge. OpenAI TTS uses its own provider
// voice configuration, so the language-mapped Edge voices are not editable in
// that mode.
if (ttsVoiceSelect) {
    ttsVoiceSelect.addEventListener('change', () => {
        const languageForVoice = VOICE_LANGUAGES[ttsVoiceSelect.value];
        if (languageForVoice && languageSelect) {
            languageSelect.value = languageForVoice;
            applyLessonLanguage();
            updateReviewStats();
        }
    });
}
function syncVoiceControlState() {
    if (!ttsVoiceSelect) return;
    const provider = ttsProviderSelect ? ttsProviderSelect.value : 'edge';
    const languageMapped = provider === 'edge' || provider === 'auto';
    ttsVoiceSelect.disabled = !languageMapped;
    ttsVoiceSelect.setAttribute('aria-disabled', String(!languageMapped));
    ttsVoiceSelect.dispatchEvent(new Event('p2l:statechange'));
    ttsVoiceSelect.title = languageMapped
        ? 'Voice is mapped to the selected lesson language.'
        : 'OpenAI TTS uses its configured provider voice.';
}
if (ttsProviderSelect) {
    ttsProviderSelect.addEventListener('change', syncVoiceControlState);
}
applyLessonLanguage();
syncVoiceControlState();

// Cache bypass is the default so a new lesson always reflects the latest
// prompt, scene policy, and visual-generation code. Keep this explicit because
// browsers may restore checkbox state across reloads.
if (bypassCacheCheckbox) bypassCacheCheckbox.checked = true;
if (bypassSceneCacheCheckbox) bypassSceneCacheCheckbox.checked = true;

// Scene Review Elements
const reviewSection = document.getElementById('review-section');
const scenesContainer = document.getElementById('scenes-container');
const addSceneBtn = document.getElementById('add-scene-btn');
const approveBtn = document.getElementById('approve-btn');
const reviewStats = document.getElementById('review-stats');

// Theme + elapsed timer elements
const themeToggle = document.getElementById('theme-toggle');
const progressElapsed = document.getElementById('progress-elapsed');
const progressSpinner = document.getElementById('progress-spinner');
const progressStage = document.getElementById('progress-stage');
const progressEta = document.getElementById('progress-eta');
const progressTitle = document.getElementById('progress-title');
const progressSubtitle = document.getElementById('progress-subtitle');
const generationError = document.getElementById('generation-error');
const generationErrorTitle = document.getElementById('generation-error-title');
const generationErrorMessage = document.getElementById('generation-error-message');
const generationErrorHelp = document.getElementById('generation-error-help');
const recoveryActions = document.getElementById('recovery-actions');
const retryFailedBtn = document.getElementById('retry-failed-btn');
const sceneRecoveryPanel = document.getElementById('scene-recovery-panel');
const sceneRecoverySummary = document.getElementById('scene-recovery-summary');
const sceneRecoveryButtons = document.getElementById('scene-recovery-buttons');

// Progress steps
const steps = {
    script: document.getElementById('step-script'),
    tts: document.getElementById('step-tts'),
    code: document.getElementById('step-code'),
    video: document.getElementById('step-video')
};

// State
let currentJobId = null;
let progressInterval = null;
let pollInFlight = false;
let pollFailureCount = 0;
let lastAppliedMessageSeq = 0;
let lastLoggedMessage = null;
// Highest activity-feed seq already rendered. Sent back as ?since= so each poll
// returns only new entries — the feed is append-only, so nothing is missed even
// when a scene emits a dozen messages inside one 2s polling interval.
let lastLoggedSeq = 0;
let jobStartTime = null;
let elapsedInterval = null;
const ACTIVE_JOB_STORAGE_KEY = 'p2l.activeJobId';

function isValidJobId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value);
}

function rememberActiveJob(jobId) {
    if (!isValidJobId(jobId)) return;
    try {
        window.sessionStorage.setItem(ACTIVE_JOB_STORAGE_KEY, jobId);
    } catch (_) {
        // Storage can be disabled; the URL remains a recovery path.
    }
    const url = new URL(window.location.href);
    url.searchParams.set('job', jobId);
    window.history.replaceState(null, '', url);
}

function restoreActiveJob() {
    const params = new URLSearchParams(window.location.search);
    const requestedJob = params.get('job') || params.get('jobId') || params.get('job_id');
    let jobId = isValidJobId(requestedJob) ? requestedJob : null;
    if (!jobId) {
        try {
            const storedJob = window.sessionStorage.getItem(ACTIVE_JOB_STORAGE_KEY);
            jobId = isValidJobId(storedJob) ? storedJob : null;
        } catch (_) {
            jobId = null;
        }
    }
    if (!jobId || currentJobId) return;

    currentJobId = jobId;
    if (progressSection) progressSection.classList.remove('hidden');
    if (resultSection) resultSection.classList.add('hidden');
    resetProgress();
    startElapsedTimer();
    startProgressPolling();
}

const {
    explanationModeDescriptions: EXPLANATION_MODE_DESCRIPTIONS,
    hybridModeDescription: HYBRID_MODE_DESCRIPTION,
    modelDescriptions: MODEL_DESCRIPTIONS
} = window.P2L_UI_CONFIG;

function updateModelDescription() {
    const help = document.getElementById('llm-select-help');
    if (!llmSelect || !help) return;
    help.textContent = MODEL_DESCRIPTIONS[llmSelect.value] || HYBRID_MODE_DESCRIPTION;
    const hybridGroup = document.getElementById('hybrid-group');
    if (hybridGroup) hybridGroup.classList.toggle('hidden', llmSelect.value !== 'hybrid');
}

if (llmSelect) {
    llmSelect.addEventListener('change', updateModelDescription);
}
updateModelDescription();

function updateLessonDirectionSummary() {
    if (!lessonDirectionSummary) return;

    const mode = explanationModeSelect ? explanationModeSelect.value : 'general';
    const curriculum = curriculumProfileSelect ? curriculumProfileSelect.value : 'general';
    const modeDescription = EXPLANATION_MODE_DESCRIPTIONS[mode]
        || EXPLANATION_MODE_DESCRIPTIONS.general;
    const curriculumDescription = curriculum === 'aqa_a_level_mathematics'
        ? 'Aligned to AQA A-Level Mathematics (7357).'
        : curriculum === 'aqa_a_level_physics'
            ? 'Aligned to AQA A-Level Physics (7408).'
            : 'No exam-board assumptions.';
    const summaryText = lessonDirectionSummary.querySelector('span');
    if (summaryText) summaryText.textContent = `${modeDescription} ${curriculumDescription}`;
}

if (explanationModeSelect) {
    explanationModeSelect.addEventListener('change', updateLessonDirectionSummary);
}
if (curriculumProfileSelect) {
    curriculumProfileSelect.addEventListener('change', updateLessonDirectionSummary);
}
updateLessonDirectionSummary();

function updateGenerationReadiness() {
    const hasTopic = Boolean(topicInput && topicInput.value.trim());
    if (generateBtn) {
        generateBtn.disabled = !hasTopic;
        generateBtn.setAttribute('aria-disabled', String(!hasTopic));
    }
    if (!generationActionDetail) return;

    if (!hasTopic) {
        generationActionDetail.textContent = 'Add a topic to begin. Your active lesson settings will appear here.';
        return;
    }

    const duration = durationSelect?.selectedOptions[0]?.textContent?.split(' (')[0] || 'Lesson';
    const mode = explanationModeSelect?.selectedOptions[0]?.textContent?.split(' â€” ')[0] || 'General';
    const language = languageSelect?.selectedOptions[0]?.textContent?.split(' â€” ')[0] || 'English';
    generationActionDetail.textContent = `${duration} · ${mode} · ${language}`;
}

if (topicInput) {
    topicInput.addEventListener('input', () => {
        document.querySelectorAll('.chip-btn.is-selected').forEach((button) => {
            if (button.dataset.topic !== topicInput.value) {
                button.classList.remove('is-selected');
                button.setAttribute('aria-pressed', 'false');
            }
        });
        updateGenerationReadiness();
    });
}
[durationSelect, explanationModeSelect, curriculumProfileSelect, languageSelect].forEach((control) => {
    control?.addEventListener('change', updateGenerationReadiness);
});
if (ttsToggle && ttsStatusLabel) {
    const updateNarrationStatus = () => {
        ttsStatusLabel.textContent = ttsToggle.checked ? 'Narration on' : 'Narration off';
    };
    ttsToggle.addEventListener('change', updateNarrationStatus);
    updateNarrationStatus();
}
updateGenerationReadiness();

// Theme toggle
if (themeToggle) {
    // Announce which theme the button switches to, not just "toggle theme".
    const describeTheme = (theme) => {
        themeToggle.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
        const target = theme === 'dark' ? 'light' : 'dark';
        themeToggle.setAttribute('aria-label', `Switch to ${target} theme`);
        themeToggle.setAttribute('title', `Switch to ${target} theme`);
    };

    describeTheme(document.documentElement.getAttribute('data-theme') || 'dark');

    themeToggle.addEventListener('click', () => {
        const root = document.documentElement;
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        describeTheme(next);
        try {
            localStorage.setItem('p2l-theme', next);
        } catch (e) { /* ignore */ }
    });
}

// Elapsed time indicator
function startElapsedTimer() {
    jobStartTime = Date.now();
    updateElapsedDisplay();
    if (elapsedInterval) clearInterval(elapsedInterval);
    elapsedInterval = setInterval(updateElapsedDisplay, 1000);
}

function stopElapsedTimer() {
    if (elapsedInterval) {
        clearInterval(elapsedInterval);
        elapsedInterval = null;
    }
}

function updateElapsedDisplay() {
    if (!jobStartTime || !progressElapsed) return;
    const totalSeconds = Math.floor((Date.now() - jobStartTime) / 1000);
    const mm = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const ss = String(totalSeconds % 60).padStart(2, '0');
    progressElapsed.textContent = `${mm}:${ss}`;
}

function setProgressPresentation(state) {
    const failed = state === 'failed';
    const waiting = state === 'awaiting_approval' || state === 'awaiting_review';
    if (progressSection) {
        progressSection.classList.toggle('is-failed', failed);
    }
    if (progressTitle) {
        progressTitle.textContent = failed ? 'Generation stopped'
            : waiting ? 'Review your lesson plan'
            : 'Generating your lesson';
    }
    if (progressSubtitle) {
        progressSubtitle.textContent = failed
            ? 'Review the error below, then generate again after correcting the issue.'
            : waiting ? 'The storyboard is ready for your approval'
            : 'Creating the script, narration, and animated scenes';
    }
    if (progressSpinner) progressSpinner.classList.toggle('hidden', waiting || failed);
}

// Form submission
videoForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const topic = topicInput.value.trim();
    if (!topic) return;

    // Reset UI
    progressSection.classList.remove('hidden');
    resultSection.classList.add('hidden');
    resetProgress();
    startElapsedTimer();

    // Disable form
    generateBtn.disabled = true;
    generateBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" class="spinning">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
        </svg>
        <span>Generating Animated Lesson...</span>
    `;

    try {
        const rateVal = parseInt(ttsRateRange.value);
        const rateStr = (rateVal >= 0 ? '+' : '') + rateVal + '%';

        // Start video generation
        const response = await fetch(`${API_BASE_URL}/api/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                topic: topic,
                llm_provider: llmSelect.value,
                ...(llmSelect.value === 'hybrid' ? {
                    story_model: document.getElementById('story-model-select').value,
                    coder_model: document.getElementById('coder-model-select').value
                } : {}),
                enable_tts: ttsToggle.checked,
                tts_provider: ttsProviderSelect.value,
                tts_voice: ttsVoiceSelect.value,
                language: languageSelect ? languageSelect.value : 'en',
                tts_rate: rateStr,
                bypass_cache: bypassCacheCheckbox ? bypassCacheCheckbox.checked : true,
                bypass_scene_cache: bypassSceneCacheCheckbox ? bypassSceneCacheCheckbox.checked : true,
                target_duration: durationSelect ? parseInt(durationSelect.value) : 120,
                explanation_mode: explanationModeSelect ? explanationModeSelect.value : 'general',
                curriculum_profile: curriculumProfileSelect ? curriculumProfileSelect.value : 'general'
            })
        });

        if (!response.ok) {
            // Surface the server's real reason (e.g. stale build, bad config)
            // instead of a generic message that hides the actual problem.
            let detail = '';
            try {
                const errBody = await response.json();
                detail = errBody.error || '';
            } catch (e) { /* non-JSON response */ }
            throw new Error(detail || `Failed to start video generation (HTTP ${response.status})`);
        }

        const data = await response.json();
        currentJobId = data.job_id;
        rememberActiveJob(currentJobId);

        addLog(`[OK] [SYSTEM] Job initialized: ${currentJobId}`, 'success');
        addLog(`[INFO] [SYSTEM] Topic: ${topic}`);
        addLog(
            `[INFO] [SYSTEM] Lesson direction: `
            + `${explanationModeSelect ? explanationModeSelect.value : 'general'} / `
            + `${curriculumProfileSelect ? curriculumProfileSelect.value : 'general'}`
            + ` / ${languageSelect ? languageSelect.value : 'en'}`
        );

        // Start polling for progress
        startProgressPolling();

    } catch (error) {
        console.error('Error:', error);
        addLog(`[ERR] [SYSTEM] Error: ${error.message}`, 'error');
        resetForm();
    }
});

// Progress polling
function startProgressPolling() {
    stopProgressPolling();
    lastAppliedMessageSeq = 0;
    const poll = async () => {
        if (pollInFlight || !currentJobId) return scheduleProgressPoll(poll, 500);
        pollInFlight = true;
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/progress/${currentJobId}?since=${lastLoggedSeq}`);

            if (!response.ok) {
                throw new Error('Failed to fetch progress');
            }

            const data = await response.json();
            const seq = Number(data.message_seq || 0);
            if (seq >= lastAppliedMessageSeq) {
                lastAppliedMessageSeq = seq;
                updateProgress(data);
            }
            pollFailureCount = 0;

            // Check if completed
            if (data.status === 'completed') {
                stopProgressPolling();
                stopElapsedTimer();
                showVisualArtifacts(data.metadata);
                showResult(data.video_url, data.metadata);
                return;
            } else if (data.status === 'failed') {
                stopProgressPolling();
                stopElapsedTimer();
                setProgressPresentation('failed');
                const failure = data.metadata && data.metadata.failure;
                const stage = failure && failure.stage ? ` at ${failure.stage}` : '';
                addLog(`[ERR] [SYSTEM] Generation failed${stage}: ${data.error}`, 'error');
                showGenerationError(data.error, data.error_category);
                if (recoveryActions && data.video_data) {
                    recoveryActions.classList.remove('hidden');
                }
                showSceneRecovery(data.metadata);
                resetForm();
                return;
            } else if (data.status === 'awaiting_review') {
                stopProgressPolling();
                stopElapsedTimer();
                addLog(`[OK] [LLM] Script generation finished. Entering Scene Storyboard Studio...`, 'success');
                showReviewSection(data.video_data);
                return;
            }

        } catch (error) {
            console.error('Polling error:', error);
            pollFailureCount += 1;
            setProgressPresentation('reconnecting');
            if (progressSubtitle) {
                progressSubtitle.textContent = `Connection interrupted. Retrying (${Math.min(pollFailureCount, 5)}/5)…`;
            }
        } finally {
            pollInFlight = false;
        }
        scheduleProgressPoll(poll, Math.min(5000, 1000 + pollFailureCount * 750));
    };
    poll();
}

function scheduleProgressPoll(poll, delay) {
    if (progressInterval) clearTimeout(progressInterval);
    progressInterval = setTimeout(poll, delay);
}

function stopProgressPolling() {
    if (progressInterval) {
        clearTimeout(progressInterval);
        progressInterval = null;
    }
    pollInFlight = false;
}

// Update progress UI
function updateProgress(data) {
    const { progress, current_step, stage, stage_detail, message, messages } = data;

    setProgressPresentation(stage || data.status || 'queued');
    if (data.update_ready && progressSubtitle) {
        progressSubtitle.textContent = 'Update ready · restarting after active generation finishes';
    }
    if (progressStage) {
        progressStage.textContent = stage_detail || stage || current_step || 'Working…';
        progressStage.title = stage || current_step || '';
    }
    if (progressEta) {
        const remaining = Number(data.estimated_remaining_seconds);
        progressEta.textContent = Number.isFinite(remaining) && remaining >= 0
            ? `ETA: ~${formatDuration(remaining)}`
            : (stage === 'awaiting_approval' ? 'Waiting for approval' : 'ETA: estimating…');
    }

    // Update progress bar
    updateProgressBar(progress);

    // Update steps
    updateSteps(current_step);

    // Render every entry emitted since the last poll, in order. Falls back to
    // the single latest message for a server that predates the feed.
    if (Array.isArray(messages) && messages.length) {
        messages
            .slice()
            .sort((a, b) => (a.seq || 0) - (b.seq || 0))
            .forEach((entry) => {
                if (!entry || !entry.text || (entry.seq || 0) <= lastLoggedSeq) return;
                lastLoggedSeq = entry.seq || lastLoggedSeq;
                lastLoggedMessage = entry.text;
                addLog(entry.text);
            });
    } else if (message && message !== lastLoggedMessage) {
        lastLoggedMessage = message;
        addLog(message);
    }
}

function formatDuration(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    if (total < 60) return `${total}s`;
    return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`;
}

function updateProgressBar(progress, currentStepText = '') {
    const pct = Math.round(progress);
    progressFill.style.width = `${progress}%`;
    document.querySelector('.progress-percentage').textContent = `${pct}%`;

    // Keep the progressbar role in sync so screen readers announce the value.
    const progressBar = document.getElementById('progress-bar');
    if (progressBar) {
        progressBar.setAttribute('aria-valuenow', String(pct));
        progressBar.setAttribute('aria-valuetext',
            currentStepText ? `${pct}% — ${currentStepText}` : `${pct}%`);
    }

    const miniFill = document.getElementById('mini-bar-fill');
    const miniText = document.getElementById('mini-progress-text');
    if (miniFill) miniFill.style.width = `${progress}%`;
    if (miniText) {
        miniText.textContent = currentStepText ? `${pct}% \u2014 ${currentStepText}` : `${pct}%`;
    }
}

function updateSteps(currentStep) {
    // Storyboard direction is part of lesson planning in the four-stage UI.
    const visibleStep = currentStep === 'storyboard' ? 'script' : currentStep;
    const stepOrder = ['script', 'tts', 'code', 'video'];
    const currentIndex = stepOrder.indexOf(visibleStep);

    stepOrder.forEach((stepName, index) => {
        const stepElement = steps[stepName];
        if (!stepElement) return;

        stepElement.classList.remove('active', 'completed');

        if (index < currentIndex) {
            stepElement.classList.add('completed');
        } else if (index === currentIndex) {
            stepElement.classList.add('active');
        }
    });
}

let autoScrollEnabled = true;

function addLog(rawMessage, type = 'info') {
    if (!progressLog) return;
    const placeholder = progressLog.querySelector('.log-placeholder');
    if (placeholder) placeholder.remove();

    // Clean any legacy emoji characters
    let msg = (rawMessage || '').replace(/[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|✓|→|⚡|🎬|🎙️|🧠|📦|🖼️|🔎|⚠|✓|✗/gu, '').trim();

    // Keep operational logs useful without exposing implementation-library names
    // in the customer-facing studio.
    msg = msg
        .replace(/Manim(?: Community Edition| CE)?/gi, 'animation engine')
        .replace(/FFmpeg/gi, 'video assembly engine');

    const timestamp = new Date().toLocaleTimeString();
    
    // Extract bracketed status ([OK], [INFO], [WARN], [ERR])
    let statusCode = 'INFO';
    if (type === 'error' || msg.includes('[ERR]') || msg.includes('[FAIL]')) {
        statusCode = 'ERR';
    } else if (type === 'success' || msg.includes('[OK]') || msg.includes('[SUCCESS]')) {
        statusCode = 'OK';
    } else if (msg.includes('[WARN]')) {
        statusCode = 'WARN';
    }

    // Extract bracketed stage ([TTS], [LLM], [MANIM], [RENDER], [SYSTEM], [CACHE], [REPL])
    let stageCode = 'SYSTEM';
    const stageMatch = msg.match(/\[(TTS|LLM|MANIM|RENDER|SYSTEM|CACHE|REPL)\]/i);
    if (stageMatch) {
        stageCode = stageMatch[1].toUpperCase();
        msg = msg.replace(stageMatch[0], '').trim();
    }

    // Strip duplicate status tag prefix
    msg = msg.replace(/^\[(OK|INFO|WARN|ERR|SUCCESS|FAIL)\]\s*/i, '').trim();

    const logLine = document.createElement('div');
    logLine.className = 'log-line';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    timeSpan.textContent = `[${timestamp}]`;

    const statusSpan = document.createElement('span');
    statusSpan.className = `log-status status-${statusCode.toLowerCase()}`;
    statusSpan.textContent = `[${statusCode}]`;

    const stageSpan = document.createElement('span');
    stageSpan.className = `log-stage stage-${stageCode.toLowerCase()}`;
    stageSpan.dataset.stage = stageCode;
    stageSpan.textContent = `[${stageCode === 'MANIM' ? 'SCENES' : stageCode}]`;

    const textSpan = document.createElement('span');
    textSpan.className = `log-text log-text-${statusCode.toLowerCase()}`;
    textSpan.textContent = msg;

    logLine.appendChild(timeSpan);
    logLine.appendChild(statusSpan);
    logLine.appendChild(stageSpan);
    logLine.appendChild(textSpan);

    progressLog.appendChild(logLine);

    if (autoScrollEnabled) {
        progressLog.scrollTop = progressLog.scrollHeight;
    }
}

function resetProgress() {
    setProgressPresentation('running');
    updateProgressBar(0);
    Object.values(steps).forEach(step => {
        step.classList.remove('active', 'completed');
    });
    progressLog.innerHTML = '<div class="log-placeholder">Waiting for updates…</div>';
    lastLoggedMessage = null;
    lastLoggedSeq = 0;
    if (progressElapsed) progressElapsed.textContent = '00:00';
    if (reviewSection) {
        reviewSection.classList.add('hidden');
    }
    if (recoveryActions) recoveryActions.classList.add('hidden');
    if (sceneRecoveryPanel) sceneRecoveryPanel.classList.add('hidden');
    if (generationError) generationError.classList.add('hidden');
}

function showGenerationError(message, category) {
    if (!generationError) return;
    const text = message || 'The lesson could not be generated.';
    const isDurationMismatch = category === 'invalid_output'
        && /duration|narration|spoken/i.test(text);
    generationError.classList.remove('hidden');
    if (generationErrorTitle) {
        generationErrorTitle.textContent = isDurationMismatch
            ? 'Narration does not fit the selected duration'
            : 'Generation stopped';
    }
    if (generationErrorMessage) generationErrorMessage.textContent = text;
    if (generationErrorHelp) {
        generationErrorHelp.textContent = isDurationMismatch
            ? 'Shorten the script or choose a longer video duration, then try again.'
            : 'Review the activity log and try again.';
    }
}

if (retryFailedBtn) {
    retryFailedBtn.addEventListener('click', async () => {
        if (!currentJobId) return;
        retryFailedBtn.disabled = true;
        try {
            const response = await fetch(`${API_BASE_URL}/api/generate/retry`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({job_id: currentJobId})
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || `Recovery failed (HTTP ${response.status})`);
            }
            recoveryActions.classList.add('hidden');
            setProgressPresentation('running');
            addLog('[INFO] [SYSTEM] Recovery started; reusing successful cached artifacts.');
            startElapsedTimer();
            startProgressPolling();
        } catch (error) {
            addLog(`[ERR] [SYSTEM] ${error.message}`, 'error');
        } finally {
            retryFailedBtn.disabled = false;
        }
    });
}

function resetForm() {
    if (!generateBtn) return;
    generateBtn.disabled = false;
    generateBtn.innerHTML = `
        <span class="btn-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <polygon points="10 8 16 12 10 16 10 8"/>
            </svg>
        </span>
        <span class="btn-text">Generate Animated Lesson</span>
        <svg class="btn-arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
        </svg>
    `;
}

// Surface visual-QA artifacts (storyboard, contact sheet, QA report) as safe
// log links. Fully defensive: any missing field is simply skipped so this can
// never break the existing completion flow.
function showVisualArtifacts(metadata) {
    try {
        if (!metadata || typeof metadata !== 'object') return;
        if (metadata.distinct_visual_approaches) {
            addLog(`[OK] [MANIM] ${metadata.distinct_visual_approaches} distinct visual approaches directed by storyboard`, 'success');
        }
        if (metadata.contact_sheet_url) {
            addLog(`[INFO] [SYSTEM] Contact sheet: ${metadata.contact_sheet_url}`);
        }
        if (metadata.storyboard_url) {
            addLog(`[INFO] [SYSTEM] Storyboard: ${metadata.storyboard_url}`);
        }
        if (metadata.visual_qa_url) {
            addLog(`[INFO] [SYSTEM] Visual QA report: ${metadata.visual_qa_url}`);
        }
        const flagged = metadata.flagged_scene_count;
        if (typeof flagged === 'number' && flagged > 0) {
            addLog(`[WARN] [SYSTEM] ${flagged} scene(s) flagged for visual review`);
        }
        showSceneRecovery(metadata);
    } catch (e) {
        console.warn('artifact display skipped', e);
    }
}

function showSceneRecovery(metadata) {
    if (!sceneRecoveryPanel || !sceneRecoveryButtons || !metadata) return;
    const flagged = metadata.visual_flags || {};
    const failures = metadata.scene_failures || [];
    const indices = new Set([
        ...Object.keys(flagged).map(Number).filter(Number.isFinite),
        ...(Array.isArray(failures) ? failures.map((item) => Number(item.scene)) : [])
    ]);
    if (!indices.size) return;
    sceneRecoveryButtons.replaceChildren();
    [...indices].sort((a, b) => a - b).forEach((sceneIndex) => {
        if (!sceneIndex) return;
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn-secondary';
        retry.dataset.sceneRetry = String(sceneIndex);
        retry.textContent = `Retry scene ${sceneIndex}`;
        sceneRecoveryButtons.appendChild(retry);
        const replace = document.createElement('button');
        replace.type = 'button';
        replace.className = 'btn-secondary';
        replace.dataset.sceneReplace = String(sceneIndex);
        replace.textContent = `Replace visual ${sceneIndex}`;
        sceneRecoveryButtons.appendChild(replace);
    });
    if (sceneRecoverySummary) {
        sceneRecoverySummary.textContent = `${indices.size} scene(s) can be repaired without regenerating successful siblings.`;
    }
    sceneRecoveryPanel.classList.remove('hidden');
}

async function requestSceneRecovery(sceneIndex, visualDirection = null) {
    if (!currentJobId) return;
    const response = await fetch(`${API_BASE_URL}/api/generate/retry-scene`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({job_id: currentJobId, scene_index: sceneIndex, visual_direction: visualDirection})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Scene recovery failed');
    if (sceneRecoveryPanel) sceneRecoveryPanel.classList.add('hidden');
    if (progressSection) progressSection.classList.remove('hidden');
    if (resultSection) resultSection.classList.add('hidden');
    addLog(`[INFO] [SYSTEM] Scene ${sceneIndex} recovery queued; successful siblings will be reused.`);
    startElapsedTimer();
    startProgressPolling();
}

sceneRecoveryButtons?.addEventListener('click', async (event) => {
    const retry = event.target.closest('[data-scene-retry]');
    const replace = event.target.closest('[data-scene-replace]');
    const button = retry || replace;
    if (!button) return;
    const sceneIndex = Number(button.dataset.sceneRetry || button.dataset.sceneReplace);
    const visualDirection = replace
        ? window.prompt('Describe the replacement visual for this scene:', '')
        : null;
    if (replace && !visualDirection) return;
    button.disabled = true;
    try {
        await requestSceneRecovery(sceneIndex, visualDirection);
    } catch (error) {
        addLog(`[ERR] [SYSTEM] ${error.message}`, 'error');
        button.disabled = false;
    }
});

// Show result
function showResult(videoUrl, metadata = null) {
    const missingNarration = metadata && ['failed', 'partial'].includes(metadata.tts_status);
    addLog(missingNarration
        ? '[WARN] [TTS] Narration is missing. The rendered video is silent.'
        : '[OK] [SYSTEM] Video generation completed successfully!', missingNarration ? 'warning' : 'success');
    const resultTitle = document.getElementById('result-title');
    const resultDescription = resultSection.querySelector('.result-desc');
    if (resultTitle) resultTitle.textContent = missingNarration ? 'Video ready without narration' : 'Lesson ready';
    if (resultDescription) resultDescription.textContent = missingNarration
        ? 'Speech generation failed. Your rendered scenes are preserved, but narration is missing.'
        : 'Your approved narration and rendered scenes are assembled into a video.';

    // Update progress to 100%
    updateProgressBar(100);
    Object.values(steps).forEach(step => {
        step.classList.add('completed');
        step.classList.remove('active');
    });

    const costBadge = document.getElementById('meta-cost-badge');
    const costValue = document.getElementById('meta-cost');
    if (costBadge) costBadge.classList.add('hidden');
    if (costValue) costValue.textContent = '—';

    if (metadata) {
        if (metadata.output_duration && document.getElementById('meta-duration')) {
            document.getElementById('meta-duration').textContent = `${metadata.output_duration}s`;
        }
        if (metadata.output_size_mb && document.getElementById('meta-size')) {
            document.getElementById('meta-size').textContent = `${metadata.output_size_mb} MB`;
        }
        if (metadata.selected_model && document.getElementById('meta-model')) {
            document.getElementById('meta-model').textContent = metadata.selected_model;
        }
        const hasReportedCost = typeof metadata.total_cost_usd === 'number' && Number.isFinite(metadata.total_cost_usd);
        if (costBadge) costBadge.classList.toggle('hidden', !hasReportedCost);
        if (costValue && hasReportedCost) {
            const costNum = metadata.total_cost_usd;
            const costVal = costNum < 0.01 ? costNum.toFixed(6) : costNum.toFixed(4);
            costValue.textContent = `$${costVal}`;
        }
    }

    // Show result section
    setTimeout(() => {
        resultSection.classList.remove('hidden');
        resultVideo.src = videoUrl;
        const subtitleUrl = metadata && metadata.subtitle_url;
        if (subtitleUrl) {
            resultVideo.querySelectorAll('track[data-p2l-subtitles]').forEach(track => track.remove());
            const track = document.createElement('track');
            track.kind = 'subtitles';
            track.src = subtitleUrl;
            track.srclang = (metadata.language || 'en');
            const subtitleLabels = { en: 'English', ar: 'Arabic', ta: 'Tamil', es: 'Spanish', fr: 'French' };
            track.label = subtitleLabels[track.srclang] || 'English';
            track.default = true;
            track.dataset.p2lSubtitles = 'true';
            resultVideo.appendChild(track);
        }
        downloadBtn.href = videoUrl;

        // Populate generated scene source in the inspector if available.
        if (resultManimCode && metadata && metadata.generated_manim_code) {
            resultManimCode.textContent = metadata.generated_manim_code;
        } else if (resultManimCode) {
            resultManimCode.textContent = '# Scene code was not returned with this job.';
        }

        // Scroll to result
        resultSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        resetForm();
    }, 1000);
}

// Cinema Showcase Tab Logic & Code Inspector
const tabBtnVideo = document.getElementById('tab-btn-video');
const tabBtnCode = document.getElementById('tab-btn-code');
const showcaseFrameVideo = document.getElementById('showcase-frame-video');
const showcaseFrameCode = document.getElementById('showcase-frame-code');
const copyCodeBtn = document.getElementById('copy-code-btn');
const resultManimCode = document.getElementById('result-manim-code');

if (tabBtnVideo && tabBtnCode && showcaseFrameVideo && showcaseFrameCode) {
    // One switcher for both tabs so the .active class and aria-selected can
    // never disagree about which panel is showing.
    const selectShowcaseTab = (showCode) => {
        tabBtnCode.classList.toggle('active', showCode);
        tabBtnVideo.classList.toggle('active', !showCode);
        tabBtnCode.setAttribute('aria-selected', showCode ? 'true' : 'false');
        tabBtnVideo.setAttribute('aria-selected', showCode ? 'false' : 'true');
        showcaseFrameCode.classList.toggle('hidden', !showCode);
        showcaseFrameVideo.classList.toggle('hidden', showCode);
    };

    tabBtnVideo.addEventListener('click', () => selectShowcaseTab(false));
    tabBtnCode.addEventListener('click', () => selectShowcaseTab(true));

    // Left/right arrows move between tabs, as expected of a tablist.
    document.querySelector('.cinema-tab-header')?.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const showCode = !tabBtnCode.classList.contains('active');
        selectShowcaseTab(showCode);
        (showCode ? tabBtnCode : tabBtnVideo).focus();
    });
}

if (copyCodeBtn && resultManimCode) {
    copyCodeBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(resultManimCode.textContent);
        copyCodeBtn.textContent = 'Copied!';
        setTimeout(() => { copyCodeBtn.textContent = 'Copy Scene Source'; }, 2000);
    });
}

// Smooth scroll for navigation
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// Add spinning animation for loading state
const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    .spinning {
        animation: spin 1s linear infinite;
    }
`;
document.head.appendChild(style);

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    stopProgressPolling();
});

// Advanced accordion toggle logic
if (advancedToggle && advancedAccordion) {
    advancedToggle.addEventListener('click', () => {
        const isExpanded = advancedAccordion.classList.toggle('active');
        advancedToggle.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    });
}

// Speech rate override slider logic
if (ttsRateRange && ttsRateValue) {
    ttsRateRange.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        ttsRateValue.textContent = (val >= 0 ? '+' : '') + val + '%';
        updateReviewStats();
    });
}

// Scene review logic & interactive editing
let currentScenes = [];

const NARRATION_WORDS_PER_SECOND = Object.freeze({
    en: 2.6,
    ar: 1.8,
    ta: 2.2,
    es: 2.3,
    fr: 2.2
});

function currentNarrationWordsPerSecond() {
    const language = languageSelect ? languageSelect.value : 'en';
    const base = NARRATION_WORDS_PER_SECOND[language] || NARRATION_WORDS_PER_SECOND.en;
    const provider = ttsProviderSelect ? ttsProviderSelect.value : 'edge';
    const rate = provider === 'edge' || provider === 'auto'
        ? parseInt(ttsRateRange ? ttsRateRange.value : '0') || 0
        : 0;
    return base * Math.max(0.5, Math.min(1.5, 1 + rate / 100));
}

if (durationSelect) durationSelect.addEventListener('change', updateReviewStats);
if (ttsProviderSelect) ttsProviderSelect.addEventListener('change', updateReviewStats);

function showReviewSection(video_data) {
    if (progressSection) progressSection.classList.add('hidden');
    if (reviewSection) reviewSection.classList.remove('hidden');
    
    currentScenes = (video_data || []).map((scene, index) => {
        let defaultChapter = "Chapter 1: Introduction";
        if (index >= 6) {
            defaultChapter = "Chapter 3: Summary & Conclusion";
        } else if (index >= 3) {
            defaultChapter = "Chapter 2: Core Concepts";
        }
        
        return {
            chapter: scene.chapter || defaultChapter,
            text: scene.text || "",
            animation: scene.animation || "",
            objective: scene.objective || `Understand section ${index + 1} of the lesson`,
            explanation: scene.explanation || "Detailed explanation of the visual demonstration.",
            duration: scene.duration || Math.max(1.5, Math.round(
                (scene.text || "").split(/\s+/).filter(Boolean).length
                / currentNarrationWordsPerSecond() * 10
            ) / 10)
        };
    });
    
    renderScenes();
}


function countWords(text) {
    return (text || '').trim().split(/\s+/).filter(Boolean).length;
}

function updateReviewStats() {
    if (!reviewStats) return;
    const sceneCount = currentScenes.length;
    const chapterCount = new Set(currentScenes.map(s => s.chapter)).size;

    // Project the real runtime from narration length — this, not the per-scene
    // "duration" field, is what actually determines the finished video length.
    const totalWords = currentScenes.reduce((sum, s) => sum + countWords(s.text), 0);
    const wordsPerSecond = currentNarrationWordsPerSecond();
    const projected = totalWords / wordsPerSecond;
    const target = durationSelect ? parseInt(durationSelect.value) : 0;

    let targetPill = '';
    if (target) {
        targetPill = `<span class="stat-pill stat-pill-runtime" title="Estimate from ${totalWords} words at ${wordsPerSecond.toFixed(2)} words/sec; actual video follows measured narration">
            ~${Math.round(projected)}s estimated &middot; ${target}s planning target
        </span>`;
    }

    reviewStats.innerHTML = `
        <span class="stat-pill">${sceneCount} scene${sceneCount === 1 ? '' : 's'}</span>
        <span class="stat-pill">${chapterCount} chapter${chapterCount === 1 ? '' : 's'}</span>
        <span class="stat-pill">${totalWords} words</span>
        ${targetPill}
    `;
}

/* ============================================================
   Storyboard rendering

   Scene text never appears inside the generated markup. The structure is
   built from indices and boolean flags only, and every user-editable value
   is then assigned through the `.value` property.

   The previous version interpolated escaped scene text straight into
   attributes like `onchange="updateChapterName('...', this.value)"`. That
   cannot be made safe by escaping: the HTML parser decodes `&#039;` back to
   a bare apostrophe *before* the JS is compiled, so a perfectly ordinary
   chapter name — "Newton's Laws", "Euler's Identity" — produced a handler
   that failed to parse, and renaming that chapter silently did nothing.
   Delegated listeners remove the whole class of problem, and with it ten
   `window.*` globals that existed only so inline attributes could reach
   these functions.
   ============================================================ */

// Fields on a scene object that map 1:1 to an editable control in the card.
const SCENE_TEXT_FIELDS = ['chapter', 'objective', 'text', 'animation', 'explanation'];

function buildChapterDivider(chapter) {
    const divider = document.createElement('div');
    divider.className = 'chapter-header-divider';
    divider.innerHTML = `
        <div class="chapter-title-wrapper">
            <span class="chapter-badge">Chapter</span>
            <input type="text" class="chapter-title-input" data-chapter-rename
                aria-label="Chapter title">
        </div>
    `;
    const input = divider.querySelector('.chapter-title-input');
    input.value = chapter || '';
    // The name being renamed *from*. Reading it back off the input at change
    // time would give the new value, which matches nothing.
    input.dataset.previousChapter = chapter || '';
    return divider;
}

function buildSceneCard(scene, index, total) {
    const card = document.createElement('div');
    card.className = 'scene-card';
    card.setAttribute('draggable', 'true');
    card.dataset.index = index;

    const isFirst = index === 0;
    const isLast = index === total - 1;

    card.innerHTML = `
        <div class="scene-card-header">
            <span class="scene-number-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="scene-drag-handle" aria-hidden="true">
                    <circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="19" r="1"></circle>
                    <circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="19" r="1"></circle>
                </svg>
                Scene ${index + 1}
            </span>
            <div class="scene-card-controls">
                <button type="button" class="scene-btn" data-action="move-up" title="Move Up" aria-label="Move scene ${index + 1} up" ${isFirst ? 'disabled' : ''}>&#9650;</button>
                <button type="button" class="scene-btn" data-action="move-down" title="Move Down" aria-label="Move scene ${index + 1} down" ${isLast ? 'disabled' : ''}>&#9660;</button>
                <button type="button" class="scene-btn" data-action="split" title="Split Scene">Split</button>
                <button type="button" class="scene-btn" data-action="merge" title="Merge with Next" ${isLast ? 'disabled' : ''}>Merge</button>
                <button type="button" class="scene-btn" data-action="duplicate" title="Duplicate Scene">Duplicate</button>
                <button type="button" class="scene-btn btn-danger" data-action="delete" title="Delete Scene">Delete</button>
            </div>
        </div>
        <div class="scene-card-body">
            <div class="scene-card-col">
                <label class="form-label" for="scene-${index}-chapter">Chapter Title</label>
                <input type="text" id="scene-${index}-chapter" class="scene-input" data-field="chapter">
            </div>
            <div class="scene-card-col">
                <label class="form-label" for="scene-${index}-objective">Learning Objective</label>
                <input type="text" id="scene-${index}-objective" class="scene-input" data-field="objective">
            </div>

            <div class="scene-card-col">
                <label class="form-label" for="scene-${index}-text">Narration Text</label>
                <textarea id="scene-${index}-text" class="scene-textarea text-input-field" data-field="text"></textarea>
            </div>
            <div class="scene-card-col">
                <label class="form-label" for="scene-${index}-animation">Animation Description</label>
                <textarea id="scene-${index}-animation" class="scene-textarea" data-field="animation"></textarea>
            </div>

            <div class="scene-input-row">
                <div class="scene-input-group">
                    <label class="form-label" for="scene-${index}-explanation">Detailed Explanation</label>
                    <textarea id="scene-${index}-explanation" class="scene-textarea scene-textarea-short" data-field="explanation"></textarea>
                </div>
                <div class="scene-input-group">
                    <label class="form-label" for="scene-${index}-duration">Duration (seconds)</label>
                    <input type="number" step="0.1" id="scene-${index}-duration" class="scene-input duration-input-field" data-field="duration">
                </div>
            </div>
        </div>
    `;

    SCENE_TEXT_FIELDS.forEach((field) => {
        const el = card.querySelector(`[data-field="${field}"]`);
        if (el) el.value = scene[field] || '';
    });
    const durationEl = card.querySelector('[data-field="duration"]');
    if (durationEl) durationEl.value = scene.duration;

    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragover', handleDragOver);
    card.addEventListener('drop', handleDrop);
    card.addEventListener('dragend', handleDragEnd);

    return card;
}

function renderScenes() {
    if (!scenesContainer) return;
    scenesContainer.innerHTML = '';
    updateReviewStats();

    let lastChapter = null;
    const total = currentScenes.length;

    currentScenes.forEach((scene, index) => {
        if (scene.chapter !== lastChapter) {
            lastChapter = scene.chapter;
            scenesContainer.appendChild(buildChapterDivider(scene.chapter));
        }
        scenesContainer.appendChild(buildSceneCard(scene, index, total));
    });
}

/* ---- Storyboard mutations ------------------------------------------- */

function renameChapter(oldName, newName) {
    currentScenes.forEach((scene) => {
        if (scene.chapter === oldName) scene.chapter = newName;
    });
    renderScenes();
}

function updateSceneField(index, field, value) {
    const scene = currentScenes[index];
    if (!scene) return;
    scene[field] = value;
    if (field === 'duration') updateReviewStats();
}

function updateSceneText(index, value) {
    const scene = currentScenes[index];
    if (!scene) return;
    scene.text = value;

    // Narration length is what actually drives runtime, so the duration field
    // is recomputed from it rather than edited independently.
    const words = countWords(value);
    scene.duration = Math.max(1.5, Math.round(
        words / currentNarrationWordsPerSecond() * 10
    ) / 10);

    // Written straight to the input instead of re-rendering, which would
    // destroy the textarea the user is currently typing into.
    const card = scenesContainer.querySelector(`.scene-card[data-index="${index}"]`);
    const durInput = card && card.querySelector('[data-field="duration"]');
    if (durInput) durInput.value = scene.duration;

    updateReviewStats();
}

function moveScene(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= currentScenes.length) return;
    const temp = currentScenes[index];
    currentScenes[index] = currentScenes[target];
    currentScenes[target] = temp;
    renderScenes();
}

function deleteScene(index) {
    currentScenes.splice(index, 1);
    renderScenes();
}

function duplicateScene(index) {
    const source = currentScenes[index];
    if (!source) return;
    currentScenes.splice(index + 1, 0, {
        chapter: source.chapter,
        text: source.text,
        animation: source.animation,
        objective: source.objective + ' (Copy)',
        explanation: source.explanation || '',
        duration: source.duration
    });
    renderScenes();
}

// Duration is derived from narration length, so a split part always gets the
// duration its own share of the text implies rather than half the original.
function makeScenePart(source, text, partLabel) {
    return {
        chapter: source.chapter,
        text: text,
        animation: source.animation + ' (' + partLabel + ')',
        objective: source.objective + ' (' + partLabel + ')',
        explanation: (source.explanation || '') + ' (' + partLabel + ')',
        duration: Math.max(1.5, Math.round(
            countWords(text) / currentNarrationWordsPerSecond() * 10
        ) / 10)
    };
}

function splitScene(index) {
    const source = currentScenes[index];
    if (!source) return;
    const text = source.text || '';
    const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g);

    let firstHalf;
    let secondHalf;
    if (sentences && sentences.length > 1) {
        const mid = Math.ceil(sentences.length / 2);
        firstHalf = sentences.slice(0, mid).join('').trim();
        secondHalf = sentences.slice(mid).join('').trim();
    } else {
        // No sentence boundary to split on — fall back to the midpoint.
        const mid = Math.floor(text.length / 2);
        firstHalf = text.substring(0, mid).trim();
        secondHalf = text.substring(mid).trim();
    }

    currentScenes.splice(index, 1,
        makeScenePart(source, firstHalf, 'Part 1'),
        makeScenePart(source, secondHalf, 'Part 2'));
    renderScenes();
}

function mergeScene(index) {
    if (index >= currentScenes.length - 1) return;
    const current = currentScenes[index];
    const next = currentScenes[index + 1];

    currentScenes.splice(index, 2, {
        chapter: current.chapter,
        text: (current.text + ' ' + next.text).trim(),
        animation: (current.animation + ' | ' + next.animation).trim(),
        objective: current.objective,
        explanation: ((current.explanation || '') + ' ' + (next.explanation || '')).trim(),
        duration: current.duration + next.duration
    });
    renderScenes();
}

/* ---- Delegated storyboard events -------------------------------------
   Bound once to the container rather than per card, so re-rendering the
   storyboard never has to rewire anything. */

const SCENE_ACTIONS = {
    'move-up': (i) => moveScene(i, -1),
    'move-down': (i) => moveScene(i, 1),
    'split': splitScene,
    'merge': mergeScene,
    'duplicate': duplicateScene,
    'delete': deleteScene
};

function initStoryboardEvents() {
    if (!scenesContainer) return;

    scenesContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn || btn.disabled) return;
        const card = btn.closest('.scene-card');
        if (!card) return;
        const action = SCENE_ACTIONS[btn.dataset.action];
        if (action) action(Number(card.dataset.index));
    });

    scenesContainer.addEventListener('input', (e) => {
        const field = e.target.dataset.field;
        if (!field) return;
        const card = e.target.closest('.scene-card');
        if (!card) return;
        const index = Number(card.dataset.index);

        if (field === 'text') {
            updateSceneText(index, e.target.value);
        } else if (field === 'duration') {
            updateSceneField(index, 'duration', parseFloat(e.target.value) || 0);
        } else {
            updateSceneField(index, field, e.target.value);
        }
    });

    // Re-grouping runs on `change` (commit/blur), not `input`: re-rendering on
    // every keystroke would tear out the field being typed into.
    scenesContainer.addEventListener('change', (e) => {
        if (e.target.matches('[data-chapter-rename]')) {
            renameChapter(e.target.dataset.previousChapter, e.target.value);
        } else if (e.target.dataset.field === 'chapter') {
            renderScenes();
        }
    });
}

initStoryboardEvents();

// Drag and drop elements logic
let dragSourceElement = null;

function handleDragStart(e) {
    this.classList.add('dragging');
    dragSourceElement = this;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.index);
}

function handleDragOver(e) {
    if (e.preventDefault) {
        e.preventDefault();
    }
    e.dataTransfer.dropEffect = 'move';
    // Show the drop target so reordering isn't a blind guess.
    if (this !== dragSourceElement) {
        document.querySelectorAll('.scene-card.drag-over')
            .forEach(card => card.classList.remove('drag-over'));
        this.classList.add('drag-over');
    }
    return false;
}

function handleDrop(e) {
    e.stopPropagation();
    this.classList.remove('drag-over');
    if (dragSourceElement !== this) {
        const srcIndex = parseInt(e.dataTransfer.getData('text/plain'));
        const destIndex = parseInt(this.dataset.index);
        
        const item = currentScenes.splice(srcIndex, 1)[0];
        currentScenes.splice(destIndex, 0, item);
        
        renderScenes();
    }
    return false;
}

function handleDragEnd(e) {
    this.classList.remove('dragging');
    const cards = document.querySelectorAll('.scene-card');
    cards.forEach(card => card.classList.remove('dragging', 'drag-over'));
}

if (addSceneBtn) {
    addSceneBtn.addEventListener('click', () => {
        const lastChapter = currentScenes.length > 0 ? currentScenes[currentScenes.length - 1].chapter : "Chapter 1: Introduction";
        currentScenes.push({
            chapter: lastChapter,
            text: "New scene text narration.",
            animation: "Description of animation.",
            objective: "Learning goal",
            explanation: "Detailed explanation of visual demonstration.",
            duration: 4.0
        });
        renderScenes();
        if (scenesContainer && scenesContainer.lastElementChild) {
            scenesContainer.lastElementChild.scrollIntoView({ behavior: 'smooth' });
        }
    });
}

if (approveBtn) {
    approveBtn.addEventListener('click', async () => {
        approveBtn.disabled = true;
        if (progressSection) progressSection.classList.remove('hidden');
        
        addLog(`[INFO] [SYSTEM] Submitting revised scenes list to rendering pipeline...`);
        try {
            const response = await fetch(`${API_BASE_URL}/api/generate/continue`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    job_id: currentJobId,
                    video_data: currentScenes
                })
            });
            
            if (!response.ok) {
                let detail = '';
                try {
                    const errBody = await response.json();
                    detail = errBody.error || '';
                } catch (e) {}
                throw new Error(detail || 'Failed to resume video generation');
            }
            
            if (reviewSection) reviewSection.classList.add('hidden');
            if (generationError) generationError.classList.add('hidden');
            addLog(`[OK] [LLM] Scene storyboard approved with ${currentScenes.length} scenes.`, 'success');
            startElapsedTimer();
            addLog(`[OK] [SYSTEM] Rendering pipeline resumed successfully`, 'success');
            startProgressPolling();
        } catch (error) {
            console.error('Error resuming:', error);
            addLog(`[ERR] [SYSTEM] Error resuming: ${error.message}`, 'error');
            showGenerationError(error.message);
        } finally {
            approveBtn.disabled = false;
        }
    });
}

// Terminal Action Handlers (Copy, Clear, Auto-scroll)
document.addEventListener('DOMContentLoaded', () => {
    restoreActiveJob();

    const copyLogBtn = document.getElementById('copy-log-btn');
    const clearLogBtn = document.getElementById('clear-log-btn');
    const autoscrollToggleBtn = document.getElementById('autoscroll-toggle-btn');

    if (copyLogBtn) {
        copyLogBtn.addEventListener('click', () => {
            if (!progressLog) return;
            const logLines = Array.from(progressLog.querySelectorAll('.log-line'))
                .map(line => {
                    const time = line.querySelector('.log-time')?.textContent || '';
                    const status = line.querySelector('.log-status')?.textContent || '';
                    const stage = line.querySelector('.log-stage')?.textContent || '';
                    const text = line.querySelector('.log-text')?.textContent || '';
                    return `${time} ${status} ${stage} ${text}`.trim();
                })
                .join('\n');

            navigator.clipboard.writeText(logLines || 'No log output.').then(() => {
                const orig = copyLogBtn.textContent;
                copyLogBtn.textContent = 'COPIED!';
                copyLogBtn.style.color = '#34d399';
                setTimeout(() => {
                    copyLogBtn.textContent = orig;
                    copyLogBtn.style.color = '';
                }, 2000);
            }).catch(err => {
                console.error('Clipboard copy failed:', err);
            });
        });
    }

    if (clearLogBtn) {
        clearLogBtn.addEventListener('click', () => {
            if (progressLog) {
                progressLog.innerHTML = '<div class="log-placeholder">Console output cleared.</div>';
            }
        });
    }

    if (autoscrollToggleBtn) {
        autoscrollToggleBtn.addEventListener('click', () => {
            autoScrollEnabled = !autoScrollEnabled;
            autoscrollToggleBtn.textContent = autoScrollEnabled ? 'SCROLL: ON' : 'SCROLL: OFF';
            autoscrollToggleBtn.style.color = autoScrollEnabled ? '' : '#8b949e';
        });
    }

    // Terminal Log Filter Pills handler
    const filterPills = document.querySelectorAll('.filter-pill');
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            const targetFilter = pill.dataset.filter;

            if (!progressLog) return;
            const logLines = progressLog.querySelectorAll('.log-line');
            logLines.forEach(line => {
                if (targetFilter === 'ALL') {
                    line.style.display = 'flex';
                } else if (targetFilter === 'ERRORS') {
                    const statusText = line.querySelector('.log-status')?.textContent || '';
                    line.style.display = (statusText.includes('ERR') || statusText.includes('WARN')) ? 'flex' : 'none';
                } else {
                    const stageElement = line.querySelector('.log-stage');
                    const stageValue = stageElement?.dataset.stage || stageElement?.textContent || '';
                    line.style.display = stageValue.includes(targetFilter) ? 'flex' : 'none';
                }
            });
        });
    });

    /* ============================================================
       Studio Motion System

       Owns every piece of ambient motion on the page: the custom cursor,
       the pointer glow, the particle field, card spotlights/tilt, scroll
       reveals and the condensed header.

       Two rules shape the whole module:

       1. It is all decoration, so it only switches on for a fine pointer
          with no reduced-motion preference — and it re-evaluates whenever
          either media query changes, so turning on "reduce motion"
          mid-session hands the native cursor straight back.
       2. One rAF loop drives everything. Separate loops per effect made
          the cost invisible and unbounded; here there is a single frame
          budget that pauses on a hidden tab and while a render job runs.
       ============================================================ */
    (function initStudioMotion() {
        const root = document.documentElement;
        const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

        let cursorDot = document.getElementById('cursor-dot');
        let cursorRing = document.getElementById('cursor-ring');
        if (!cursorDot) {
            cursorDot = document.createElement('div');
            cursorDot.id = 'cursor-dot';
            cursorDot.setAttribute('aria-hidden', 'true');
            document.body.appendChild(cursorDot);
        }
        if (!cursorRing) {
            cursorRing = document.createElement('div');
            cursorRing.id = 'cursor-ring';
            cursorRing.setAttribute('aria-hidden', 'true');
            document.body.appendChild(cursorRing);
        }
        let pointerGlow = document.querySelector('.pointer-glow');
        if (!pointerGlow) {
            pointerGlow = document.createElement('div');
            pointerGlow.className = 'pointer-glow';
            pointerGlow.setAttribute('aria-hidden', 'true');
            document.body.appendChild(pointerGlow);
        }
        const auroraField = document.querySelector('.ambient-glow');
        const header = document.querySelector('.header');
        const canvas = document.getElementById('particle-canvas');

        // Viewport-space pointer position, shared by cursor, glow and spotlights.
        let pointerX = window.innerWidth / 2;
        let pointerY = window.innerHeight / 2;

        const richMotion = () => finePointerQuery.matches && !reduceMotionQuery.matches;

        /* ---------------------------------------------------------
           Custom cursor
           --------------------------------------------------------- */

        // Elements that should feel "clickable" vs. ones where a text caret is
        // the honest affordance. Inputs deliberately keep an I-beam: swapping a
        // caret for a decorative ring makes a text field harder to aim at.
        const HOVER_TARGETS = 'a, button, [role="option"], summary, .chip-btn, ' +
            '.filter-pill, .terminal-btn, .scene-btn, .toggle-switch, ' +
            '.custom-checkbox, .cinema-tab-btn, .custom-glass-trigger, ' +
            '.form-slider, .theme-toggle';
        const TEXT_TARGETS = 'input:not([type="checkbox"]):not([type="range"]), ' +
            'textarea, [contenteditable="true"]';

        let cursorActive = false;
        let ringX = pointerX;
        let ringY = pointerY;

        function onPointerMove(e) {
            pointerX = e.clientX;
            pointerY = e.clientY;
        }

        function onCursorOver(e) {
            if (!cursorRing || !e.target || !e.target.closest) return;
            cursorRing.classList.toggle('is-hover', !!e.target.closest(HOVER_TARGETS));
            cursorRing.classList.toggle('is-text', !!e.target.closest(TEXT_TARGETS));
        }

        function createClickRipple(x, y) {
            if (!cursorActive) return;
            const ripple = document.createElement('div');
            ripple.className = 'cursor-click-ripple';
            const basePos = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)';
            ripple.style.transform = basePos + ' scale(0.5)';
            document.body.appendChild(ripple);
            requestAnimationFrame(() => {
                ripple.style.transform = basePos + ' scale(3.2)';
                ripple.classList.add('is-active');
            });
            setTimeout(() => {
                ripple.remove();
            }, 430);
        }

        function onCursorDown() {
            if (cursorRing) cursorRing.classList.add('is-press');
            createClickRipple(pointerX, pointerY);
        }

        function onCursorUp() {
            if (cursorRing) cursorRing.classList.remove('is-press');
        }

        function onCursorOut(e) {
            // relatedTarget is null only when the pointer actually left the window.
            if (e.relatedTarget || !cursorRing || !cursorDot) return;
            cursorRing.classList.add('is-out');
            cursorDot.classList.add('is-out');
        }

        function onCursorIn() {
            if (!cursorRing || !cursorDot) return;
            cursorRing.classList.remove('is-out');
            cursorDot.classList.remove('is-out');
        }

        function enableCursor() {
            if (cursorActive || !cursorDot || !cursorRing) return;
            cursorActive = true;
            // This class is the *only* thing that hides the native cursor, so a
            // JS failure can never leave the page with no pointer at all.
            root.classList.add('has-custom-cursor');
            document.addEventListener('pointerover', onCursorOver, { passive: true });
            document.addEventListener('pointerdown', onCursorDown, { passive: true });
            document.addEventListener('pointerup', onCursorUp, { passive: true });
            document.addEventListener('pointerout', onCursorOut, { passive: true });
            document.addEventListener('pointerover', onCursorIn, { passive: true });
        }

        function disableCursor() {
            if (!cursorActive) return;
            cursorActive = false;
            root.classList.remove('has-custom-cursor');
            document.removeEventListener('pointerover', onCursorOver);
            document.removeEventListener('pointerdown', onCursorDown);
            document.removeEventListener('pointerup', onCursorUp);
            document.removeEventListener('pointerout', onCursorOut);
            document.removeEventListener('pointerover', onCursorIn);
            cursorRing.classList.remove('is-hover', 'is-text', 'is-press');
        }

        /* ---------------------------------------------------------
           Particle field
           --------------------------------------------------------- */

        const ctx = canvas ? canvas.getContext('2d') : null;
        let particles = [];
        let canvasW = 0;
        let canvasH = 0;
        const LINK_DIST = 118;
        const LINK_DIST_SQ = LINK_DIST * LINK_DIST;

        function sizeCanvas() {
            if (!canvas || !ctx) return;
            // Cap DPR at 2: past that the extra pixels cost real time and buy
            // nothing on a field of 2px dots.
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvasW = window.innerWidth;
            canvasH = window.innerHeight;
            canvas.width = Math.round(canvasW * dpr);
            canvas.height = Math.round(canvasH * dpr);
            canvas.style.width = canvasW + 'px';
            canvas.style.height = canvasH + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function seedParticles() {
            // Scale the count to the viewport instead of a flat 50: the link pass
            // is O(n^2), so a phone-sized window should not pay a desktop price.
            const target = Math.round((canvasW * canvasH) / 46000);
            const count = Math.max(14, Math.min(38, target));
            particles = Array.from({ length: count }, () => ({
                x: Math.random() * canvasW,
                y: Math.random() * canvasH,
                vx: (Math.random() - 0.5) * 0.22,
                vy: (Math.random() - 0.5) * 0.22,
                r: Math.random() * 1.4 + 0.6,
                a: Math.random() * 0.4 + 0.18
            }));
        }

        function drawParticles() {
            if (!ctx) return;
            ctx.clearRect(0, 0, canvasW, canvasH);

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.x += p.vx;
                p.y += p.vy;

                if (p.x < 0) p.x = canvasW;
                else if (p.x > canvasW) p.x = 0;
                if (p.y < 0) p.y = canvasH;
                else if (p.y > canvasH) p.y = 0;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(168, 85, 247, ' + p.a + ')';
                ctx.fill();

                for (let j = i + 1; j < particles.length; j++) {
                    const q = particles[j];
                    const dx = p.x - q.x;
                    const dy = p.y - q.y;
                    const distSq = dx * dx + dy * dy;
                    // Squared compare keeps the sqrt off the hot path entirely.
                    if (distSq >= LINK_DIST_SQ) continue;
                    const alpha = (1 - Math.sqrt(distSq) / LINK_DIST) * 0.14;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(q.x, q.y);
                    ctx.strokeStyle = 'rgba(129, 140, 248, ' + alpha + ')';
                    ctx.lineWidth = 0.7;
                    ctx.stroke();
                }
            }
        }

        /* ---------------------------------------------------------
           Frame loop
           --------------------------------------------------------- */

        let rafId = 0;
        let lastParticleTick = 0;
        let glowX = pointerX;
        let glowY = pointerY;
        let scrollY = window.scrollY || 0;
        let jobRunning = false;

        // The dots drift slowly enough that 30fps is indistinguishable from 60,
        // and it halves the canvas cost.
        const PARTICLE_INTERVAL = 33;

        function frame(now) {
            rafId = requestAnimationFrame(frame);

            if (cursorActive && cursorDot && cursorRing) {
                const dx = pointerX - ringX;
                const dy = pointerY - ringY;
                ringX += dx * 0.18;
                ringY += dy * 0.18;

                const dist = Math.hypot(dx, dy);
                const isText = cursorRing.classList.contains('is-text');

                cursorDot.style.transform =
                    'translate3d(' + pointerX + 'px,' + pointerY + 'px,0) translate(-50%,-50%)';

                let ringTransform = 'translate3d(' + ringX + 'px,' + ringY + 'px,0) translate(-50%,-50%)';
                if (dist > 1.2 && !isText) {
                    const angle = Math.atan2(dy, dx);
                    const stretch = Math.min(dist * 0.0035, 0.32);
                    const scaleX = (1 + stretch).toFixed(3);
                    const scaleY = (1 - stretch * 0.55).toFixed(3);
                    ringTransform += ' rotate(' + angle + 'rad) scale(' + scaleX + ',' + scaleY + ')';
                }
                cursorRing.style.transform = ringTransform;
            }

            if (pointerGlow) {
                // Heavier lag than the cursor so the light reads as atmosphere
                // rather than as something attached to the pointer.
                glowX += (pointerX - glowX) * 0.055;
                glowY += (pointerY - glowY) * 0.055;
                pointerGlow.style.transform =
                    'translate3d(' + glowX + 'px,' + glowY + 'px,0) translate(-50%,-50%)';
            }

            if (auroraField) {
                // Transform-only parallax; never touches layout.
                auroraField.style.transform =
                    'translate3d(-50%,' + (-scrollY * 0.06) + 'px,0)';
            }

            if (!jobRunning && now - lastParticleTick >= PARTICLE_INTERVAL) {
                lastParticleTick = now;
                drawParticles();
            }
        }

        function startLoop() {
            if (rafId) return;
            rafId = requestAnimationFrame(frame);
        }

        function stopLoop() {
            if (!rafId) return;
            cancelAnimationFrame(rafId);
            rafId = 0;
        }

        /* ---------------------------------------------------------
           Card spotlight + 3D tilt
           --------------------------------------------------------- */

        // Anything the pointer can act on. Hovering one of these suppresses the
        // tilt on cards that opt into flattenOnInteract.
        const TILT_FLATTEN_ON = 'button, input, select, textarea, a, label, ' +
            '[role="option"], [role="listbox"], .custom-glass-dropdown, .chip-btn';

        function attachSpotlight(card, opts) {
            if (!card.querySelector('.spotlight-overlay')) {
                const overlay = document.createElement('div');
                overlay.className = 'spotlight-overlay';
                overlay.setAttribute('aria-hidden', 'true');
                card.appendChild(overlay);
            }
            card.classList.add('spotlight-card');

            // The move handler only exists while the pointer is inside the card,
            // so an idle page has no per-card listeners running at all.
            const onMove = (e) => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                card.style.setProperty('--mouse-x', x + 'px');
                card.style.setProperty('--mouse-y', y + 'px');

                if (!opts.tilt) return;

                // Flatten instead of tilting whenever the pointer is over a
                // control, or anything inside the card has focus. Rotating the
                // surface you are aiming at shifts the target out from under
                // the cursor, and rotating it while typing is worse still — so
                // the card only tilts across its inert areas.
                if (opts.flattenOnInteract &&
                    (e.target.closest(TILT_FLATTEN_ON) || card.matches(':focus-within'))) {
                    card.style.transform = '';
                    return;
                }

                const max = opts.maxTilt;
                const rx = ((y - rect.height / 2) / (rect.height / 2)) * -max;
                const ry = ((x - rect.width / 2) / (rect.width / 2)) * max;
                card.style.transform =
                    'perspective(1100px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
            };

            card.addEventListener('pointerenter', (e) => {
                if (!richMotion() || e.pointerType !== 'mouse') return;
                card.addEventListener('pointermove', onMove);
                onMove(e);
            });

            card.addEventListener('pointerleave', () => {
                card.removeEventListener('pointermove', onMove);
                if (opts.tilt) card.style.transform = '';
            });

            // Tabbing into a field mid-hover must also drop the tilt.
            if (opts.flattenOnInteract) {
                card.addEventListener('focusin', () => { card.style.transform = ''; });
            }
        }

        // Bento cards are inert display surfaces, so they take the full tilt.
        // The generator card is a form: it tilts too, but at roughly half the
        // angle and only over its inert areas (see flattenOnInteract above).
        document.querySelectorAll('.bento-card')
            .forEach((c) => attachSpotlight(c, { tilt: true, maxTilt: 2.5 }));
        document.querySelectorAll('.generator-card')
            .forEach((c) => attachSpotlight(c, { tilt: true, maxTilt: 1.3, flattenOnInteract: true }));
        document.querySelectorAll('.step-card')
            .forEach((c) => attachSpotlight(c, { tilt: false }));

        /* ---------------------------------------------------------
           Magnetic primary action
           --------------------------------------------------------- */

        const generateBtnEl = document.getElementById('generate-btn');
        if (generateBtnEl) {
            generateBtnEl.addEventListener('pointermove', (e) => {
                if (!richMotion() || e.pointerType !== 'mouse') return;
                const rect = generateBtnEl.getBoundingClientRect();
                // Small pull (max ~5px) — enough to feel responsive, not enough
                // to make the button dodge the click.
                const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
                const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
                generateBtnEl.style.setProperty('--magnet-x', dx.toFixed(2) + 'px');
                generateBtnEl.style.setProperty('--magnet-y', dy.toFixed(2) + 'px');
            });
            generateBtnEl.addEventListener('pointerleave', () => {
                generateBtnEl.style.setProperty('--magnet-x', '0px');
                generateBtnEl.style.setProperty('--magnet-y', '0px');
            });
        }

        /* ---------------------------------------------------------
           Scroll reveals
           --------------------------------------------------------- */

        function setupReveals() {
            const groups = document.querySelectorAll('[data-reveal-group]');
            groups.forEach((group) => {
                Array.from(group.children).forEach((child, i) => {
                    child.setAttribute('data-reveal', '');
                    child.style.setProperty('--reveal-delay', i * 70 + 'ms');
                });
            });

            const items = document.querySelectorAll('[data-reveal]');
            if (!items.length) return;

            // With reduced motion we never add `reveal-ready`, so the CSS that
            // hides these elements never applies and everything is simply there.
            if (reduceMotionQuery.matches || !('IntersectionObserver' in window)) return;

            root.classList.add('reveal-ready');
            const io = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('is-revealed');
                    io.unobserve(entry.target);
                });
            }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

            items.forEach((el) => io.observe(el));

            // Failsafe. `reveal-ready` hides this content, so anything that stops
            // the observer delivering — a zero-height ancestor, a tab that never
            // becomes visible, a browser quirk — would otherwise leave the page
            // permanently blank. After 2s, show whatever is still hidden.
            window.setTimeout(() => {
                items.forEach((el) => el.classList.add('is-revealed'));
            }, 2000);
        }

        /* ---------------------------------------------------------
           Wiring
           --------------------------------------------------------- */

        // Records the offset only; the rAF loop is what actually moves anything,
        // so a fast scroll can never queue up more work than one frame's worth.
        window.addEventListener('scroll', () => {
            scrollY = window.scrollY || 0;
            if (header) header.classList.toggle('is-scrolled', scrollY > 12);
        }, { passive: true });

        window.addEventListener('resize', () => {
            sizeCanvas();
            seedParticles();
        }, { passive: true });

        window.addEventListener('pointermove', onPointerMove, { passive: true });

        // A running job owns the machine; the ambient canvas stands down until
        // the progress panel is hidden again.
        const progressSection = document.getElementById('progress-section');
        if (progressSection && 'MutationObserver' in window) {
            const sync = () => { jobRunning = !progressSection.classList.contains('hidden'); };
            sync();
            new MutationObserver(sync).observe(progressSection, {
                attributes: true,
                attributeFilter: ['class']
            });
        }

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) stopLoop();
            else if (richMotion()) startLoop();
        });

        function applyMotionMode() {
            if (richMotion()) {
                enableCursor();
                sizeCanvas();
                seedParticles();
                root.classList.add('motion-rich');
                if (!document.hidden) startLoop();
            } else {
                disableCursor();
                stopLoop();
                root.classList.remove('motion-rich');
                if (ctx) ctx.clearRect(0, 0, canvasW, canvasH);
            }
        }

        // Safari <14 only supports the deprecated addListener form.
        [reduceMotionQuery, finePointerQuery].forEach((mq) => {
            if (mq.addEventListener) mq.addEventListener('change', applyMotionMode);
            else if (mq.addListener) mq.addListener(applyMotionMode);
        });

        setupReveals();
        applyMotionMode();
        if (header) header.classList.toggle('is-scrolled', (window.scrollY || 0) > 12);
    })();

    /* ============================================================
       Glassmorphic Custom Dropdown Initializer
       ============================================================ */
    (function initGlassDropdowns() {
        const selectElements = document.querySelectorAll('select.form-select');
        let seq = 0;

        // Each dropdown registers its own close(); closing "all" then means
        // resetting every instance's aria state, not just stripping a class.
        const glassClosers = [];

        function closeAllDropdowns() {
            glassClosers.forEach(fn => fn());
            document.querySelectorAll('.glass-open').forEach(el => el.classList.remove('glass-open'));
        }

        selectElements.forEach(select => {
            const wrapper = select.closest('.select-wrapper');
            if (!wrapper || wrapper.querySelector('.custom-glass-dropdown')) return;

            // Hide native select visually while keeping it in DOM as the source
            // of truth for the form payload.
            select.style.display = 'none';

            const dropdown = document.createElement('div');
            dropdown.className = 'custom-glass-dropdown';

            const trigger = document.createElement('button');
            trigger.type = 'button';
            trigger.className = 'custom-glass-trigger';
            trigger.setAttribute('aria-haspopup', 'listbox');
            trigger.setAttribute('aria-expanded', 'false');

            // The visible <label for="..."> points at the now-hidden native
            // select, so re-hang it on the control that actually takes focus.
            const nativeLabel = select.id
                ? document.querySelector(`label[for="${select.id}"]`)
                : null;
            if (nativeLabel) {
                if (!nativeLabel.id) nativeLabel.id = `${select.id}-label`;
                trigger.setAttribute('aria-labelledby', nativeLabel.id);
            }
            const describedBy = select.getAttribute('aria-describedby');
            if (describedBy) trigger.setAttribute('aria-describedby', describedBy);

            const selectedOption = select.options[select.selectedIndex] || select.options[0];
            const triggerText = document.createElement('span');
            triggerText.className = 'glass-trigger-text';
            triggerText.textContent = selectedOption ? selectedOption.textContent : '';

            const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            chevron.setAttribute('class', 'glass-chevron');
            chevron.setAttribute('viewBox', '0 0 24 24');
            chevron.setAttribute('fill', 'none');
            chevron.setAttribute('stroke', 'currentColor');
            chevron.setAttribute('stroke-width', '2.5');
            chevron.setAttribute('aria-hidden', 'true');
            chevron.innerHTML = '<polyline points="6 9 12 15 18 9"></polyline>';

            trigger.appendChild(triggerText);
            trigger.appendChild(chevron);

            const menu = document.createElement('div');
            menu.className = 'custom-glass-menu';
            menu.id = `glass-menu-${select.id || ++seq}`;
            menu.setAttribute('role', 'listbox');
            if (nativeLabel && nativeLabel.id) {
                menu.setAttribute('aria-labelledby', nativeLabel.id);
            }
            trigger.setAttribute('aria-controls', menu.id);

            const optionEls = [];

            const syncTriggerState = () => {
                const disabled = Boolean(select.disabled);
                trigger.disabled = disabled;
                trigger.setAttribute('aria-disabled', String(disabled));
                dropdown.classList.toggle('is-disabled', disabled);
                if (disabled) close();
            };

            const commit = (idx) => {
                if (select.disabled) return;
                const opt = select.options[idx];
                if (!opt) return;
                select.selectedIndex = idx;
                triggerText.textContent = opt.textContent;
                optionEls.forEach((el, i) => {
                    el.classList.toggle('selected', i === idx);
                    el.setAttribute('aria-selected', i === idx ? 'true' : 'false');
                });
                close();
                trigger.focus();
                // Dispatch native change event so form & app listeners trigger
                select.dispatchEvent(new Event('change', { bubbles: true }));
            };

            const syncTriggerValue = () => {
                const selectedIndex = select.selectedIndex;
                const selected = select.options[selectedIndex] || select.options[0];
                if (selected) triggerText.textContent = selected.textContent;
                optionEls.forEach((el, i) => {
                    el.classList.toggle('selected', i === selectedIndex);
                    el.setAttribute('aria-selected', i === selectedIndex ? 'true' : 'false');
                });
            };

            Array.from(select.options).forEach((opt, idx) => {
                const optEl = document.createElement('div');
                const isSelected = idx === select.selectedIndex;
                optEl.className = 'custom-glass-option' + (isSelected ? ' selected' : '');
                optEl.id = `${menu.id}-opt-${idx}`;
                optEl.setAttribute('role', 'option');
                optEl.setAttribute('aria-selected', isSelected ? 'true' : 'false');

                const labelSpan = document.createElement('span');
                labelSpan.textContent = opt.textContent;
                optEl.appendChild(labelSpan);

                const checkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                checkSvg.setAttribute('class', 'glass-option-check');
                checkSvg.setAttribute('viewBox', '0 0 24 24');
                checkSvg.setAttribute('fill', 'none');
                checkSvg.setAttribute('stroke', 'currentColor');
                checkSvg.setAttribute('stroke-width', '3');
                checkSvg.setAttribute('aria-hidden', 'true');
                checkSvg.innerHTML = '<polyline points="20 6 9 17 4 12"></polyline>';
                optEl.appendChild(checkSvg);

                optEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    commit(idx);
                });

                optionEls.push(optEl);
                menu.appendChild(optEl);
            });

            // Which option the keyboard is pointing at while the menu is open.
            let activeIdx = Math.max(select.selectedIndex, 0);

            const setActive = (idx) => {
                activeIdx = Math.min(Math.max(idx, 0), optionEls.length - 1);
                optionEls.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
                const el = optionEls[activeIdx];
                if (!el) return;
                menu.setAttribute('aria-activedescendant', el.id);
                el.scrollIntoView({ block: 'nearest' });
            };

            const open = () => {
                if (select.disabled) return;
                closeAllDropdowns();
                dropdown.classList.add('open');
                trigger.setAttribute('aria-expanded', 'true');
                wrapper.classList.add('glass-open');
                const formGroup = wrapper.closest('.form-group');
                if (formGroup) formGroup.classList.add('glass-open');
                const controlsGrid = wrapper.closest(
                    '.controls-grid, .advanced-grid, .lesson-direction-grid'
                );
                if (controlsGrid) controlsGrid.classList.add('glass-open');
                setActive(select.selectedIndex);
            };

            const close = () => {
                dropdown.classList.remove('open');
                trigger.setAttribute('aria-expanded', 'false');
                menu.removeAttribute('aria-activedescendant');
                optionEls.forEach(el => el.classList.remove('active'));
                // Drop the z-index escape hatches, or a closed dropdown keeps
                // its ancestors stacked above the rest of the page.
                wrapper.classList.remove('glass-open');
                wrapper.closest('.form-group')?.classList.remove('glass-open');
                wrapper.closest(
                    '.controls-grid, .advanced-grid, .lesson-direction-grid'
                )?.classList.remove('glass-open');
            };

            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                if (dropdown.classList.contains('open')) {
                    close();
                } else {
                    open();
                }
            });

            trigger.addEventListener('keydown', (e) => {
                const isOpen = dropdown.classList.contains('open');

                switch (e.key) {
                    case 'ArrowDown':
                    case 'ArrowUp':
                        e.preventDefault();
                        if (!isOpen) { open(); return; }
                        setActive(activeIdx + (e.key === 'ArrowDown' ? 1 : -1));
                        return;
                    case 'Home':
                        if (!isOpen) return;
                        e.preventDefault();
                        setActive(0);
                        return;
                    case 'End':
                        if (!isOpen) return;
                        e.preventDefault();
                        setActive(optionEls.length - 1);
                        return;
                    case 'Enter':
                    case ' ':
                        e.preventDefault();
                        if (isOpen) { commit(activeIdx); } else { open(); }
                        return;
                    case 'Escape':
                        if (!isOpen) return;
                        e.preventDefault();
                        close();
                        return;
                    case 'Tab':
                        // Let focus move on, but don't leave a menu hanging open.
                        if (isOpen) close();
                        return;
                    default:
                        return;
                }
            });

            dropdown.appendChild(trigger);
            dropdown.appendChild(menu);
            wrapper.appendChild(dropdown);
            select.addEventListener('p2l:statechange', syncTriggerState);
            select.addEventListener('p2l:valuechange', syncTriggerValue);
            syncTriggerState();

            // Registered so closeAllDropdowns can reset aria state too, not just
            // strip the .open class.
            glassClosers.push(close);
        });

        // Close custom glass dropdowns on click outside
        document.addEventListener('click', closeAllDropdowns);
    })();
});
