const logsArea = document.getElementById('logs-area');
const resultArea = document.getElementById('result-area');
const scanBtn = document.getElementById('scan-btn');
const usernameInput = document.getElementById('username-input');
const manualInputs = document.getElementById('manual-inputs');
const validationError = document.getElementById('validation-error');
// consolidated UI: no mode radios

// Manual Input Fields removed (backend fetch only)

const LOG_DELAY = 300;

// === CONSTANTS & DICTIONARIES ===
const ARCHETYPES = {
    HIGH_RATIO_LOW_ER: "The Ghost Writer",
    HIGH_RATIO_HIGH_ER: "The Cult Leader",
    LOW_RATIO_HIGH_ER: "The Reply Guy",
    LOW_RATIO_LOW_ER: "The NPC",
    BALANCED_HIGH: "The Tech Evangelist",
    BALANCED_LOW: "The Lurker",
    CHAOTIC: "The Shitposter Sovereign"
};

const VIBE_KEYWORDS = [
    "cooked", "based", "cringe", "glazing", "mid", "motion", "aura", "brainrot", "yapping", "locked in", "mogging", "copium"
];

// === EVENT LISTENERS ===

scanBtn.addEventListener('click', () => {
    unifiedGetData();
});

usernameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') scanBtn.click();
});

function unifiedGetData() {
    // 1. Reset UI
    logsArea.innerHTML = '';
    logsArea.classList.remove('hidden');
    resultArea.classList.add('hidden');
    validationError.classList.add('hidden');
    
    // 2. Validate Inputs
    const username = usernameInput.value.trim();
    if (!validateUsername(username)) {
        showError("INVALID_IDENTIFIER: Username must be 1-15 chars, alphanumeric/underscore.");
        return;
    }

    // Backend-only: no manual stats

    // 3. Start Sequence
    runUnifiedSequence(username);
}

function validateUsername(username) {
    const handle = /^@?(\w){1,15}$/;
    const url = /^https?:\/\/(x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})(?:\/.*)?$/;
    return handle.test(username) || url.test(username);
}

// manual inputs removed: backend fetch only

function showError(msg) {
    validationError.innerText = `[!] ${msg}`;
    validationError.classList.remove('hidden');
    // Shake effect
    validationError.animate([
        { transform: 'translateX(0)' },
        { transform: 'translateX(-10px)' },
        { transform: 'translateX(10px)' },
        { transform: 'translateX(0)' }
    ], { duration: 300 });
}

async function runUnifiedSequence(username) {
    disableControls(true);

    await addLog(`[SYSTEM] Running unified pipeline for @${username}...`);

    await addLog(`[CALC] Computing Advanced Aura Algorithm...`);
    await addLog(`[CALC] Analyzing Yapper Index...`);
    await addLog(`[AI] Requesting Grok Roast...`);

    // Smart API URL determination
    // If running locally (static file or localhost), try to hit the backend at port 8001
    // If deployed (Vercel/Glitch), use relative path
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
    const apiBase = isLocal ? 'http://localhost:8001' : ''; 
    const url = `${apiBase}/analyze?username=${encodeURIComponent(username)}`;

    try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP error! status: ${resp.status}`);
        const payload = await resp.json();
        const raw = payload.raw || {};
        const aura = payload.aura || {};
        const grok = payload.grok || {};
        const engagementRateNum = aura.metrics && aura.metrics.engagementRate ? parseFloat(aura.metrics.engagementRate) : 0;
        const ratio = raw.following === 0 ? raw.followers : (raw.followers / raw.following);
        const vibe = getVibe(aura.finalScore || 0, engagementRateNum);
        const analyzedData = {
            username,
            posts: raw.post_count || 0,
            metrics: aura.metrics || {},
            finalScore: aura.finalScore || aura.final_score || 0,
            tier: aura.tier || "",
            archetype: ARCHETYPES.CHAOTIC,
            bullshit: Math.floor(Math.random() * 100) + 1,
            grok
        };
        if (ratio > 5 && engagementRateNum < 1) analyzedData.archetype = ARCHETYPES.HIGH_RATIO_LOW_ER;
        else if (ratio > 5 && engagementRateNum >= 3) analyzedData.archetype = ARCHETYPES.HIGH_RATIO_HIGH_ER;
        else if (ratio < 1 && engagementRateNum > 2) analyzedData.archetype = ARCHETYPES.LOW_RATIO_HIGH_ER;
        else if (ratio < 1 && engagementRateNum < 1) analyzedData.archetype = ARCHETYPES.LOW_RATIO_LOW_ER;
        else if (engagementRateNum > 5) analyzedData.archetype = ARCHETYPES.BALANCED_HIGH;
        else analyzedData.archetype = ARCHETYPES.BALANCED_LOW;
        
        // Handle explicit data failure
        if (analyzedData.tier.includes("Data Unavailable")) {
             analyzedData.archetype = "Ghost in the Machine";
             analyzedData.vibe = "Profile could not be scanned. Either private, suspended, or blocked by the firewall.";
        } else {
             analyzedData.vibe = vibe;
        }
        
        renderDossier(analyzedData);
    } catch (e) {
        // Fallback to offline simulation if backend is unreachable
        console.warn("Backend API unreachable. Switching to OFFLINE SIMULATION mode.");
        
        const simData = generateSimulationData(username);
        // We need to calculate the aura for the simulation data
        // Note: analyzeData expects { followers, following, posts, views, likes }
        const analyzed = analyzeData(username, {
             followers: simData.followers,
             following: simData.following,
             posts: simData.posts,
             views: simData.views,
             likes: simData.likes
        });

        renderDossier({
             username: username,
             posts: simData.posts,
             metrics: analyzed.metrics,
             finalScore: analyzed.finalScore,
             tier: analyzed.tier + " (OFFLINE SIMULATION)",
             archetype: analyzed.archetype,
             bullshit: Math.floor(Math.random() * 100) + 1,
             grok: { 
                 ";-MEV{'A'}_spirit_": "Offline Owl", 
                 "summary": "Backend server unreachable. Displaying simulated data for testing purposes." 
             },
             vibe: analyzed.vibe
        });
        
        // Show a non-blocking toast/log instead of alert
        const out = document.getElementById('grok-output');
        if (out) {
            out.innerHTML += `<div style="color: #ff3333; margin-top: 10px;">[!] CONNECTION REFUSED: USING SIMULATED DATA</div>`;
        }
    }
    disableControls(false);
}

function disableControls(disabled) {
    if (scanBtn) scanBtn.disabled = disabled;
    if (usernameInput) usernameInput.disabled = disabled;
}

// === STATISTICAL ENGINE ===

function generateSimulationData(username) {
    // Deterministic seed based on username
    const seed = username.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const rand = (offset) => {
        const x = Math.sin(seed + offset) * 10000;
        return x - Math.floor(x);
    };

    const followers = Math.floor(rand(1) * 50000) + 50;
    const following = Math.floor(rand(2) * 2000) + 10;
    const posts = Math.floor(rand(3) * 5000) + 10;
    const views = Math.floor(rand(4) * (followers * 2)) + 50; // Views often > followers
    const likes = Math.floor(rand(5) * (views * 0.05)) + 1; // Approx 5% of views
    const age = Math.floor(rand(6) * 3000) + 30; // Days

    return { followers, following, posts, views, likes, age };
}

function analyzeData(username, data) {
    // 1. Calculate Aura Metrics (Python Logic Port)
    const aura = calculateTrueAura(data.followers, data.following, data.posts, data.views, data.likes);

    // 2. Assign Archetype (Legacy Logic + Aura)
    const ratio = data.following === 0 ? data.followers : (data.followers / data.following);
    const engagementRate = parseFloat(aura.metrics.engagementRate);

    let archetype = ARCHETYPES.CHAOTIC;
    if (ratio > 5 && engagementRate < 1) archetype = ARCHETYPES.HIGH_RATIO_LOW_ER;
    else if (ratio > 5 && engagementRate >= 3) archetype = ARCHETYPES.HIGH_RATIO_HIGH_ER;
    else if (ratio < 1 && engagementRate > 2) archetype = ARCHETYPES.LOW_RATIO_HIGH_ER;
    else if (ratio < 1 && engagementRate < 1) archetype = ARCHETYPES.LOW_RATIO_LOW_ER;
    else if (engagementRate > 5) archetype = ARCHETYPES.BALANCED_HIGH;
    else archetype = ARCHETYPES.BALANCED_LOW;

    // 3. Generate Summary
    const vibe = getVibe(aura.finalScore, engagementRate);

    return {
        username,
        ...data,
        ratio: ratio.toFixed(2),
        ...aura, // tier, finalScore, metrics
        archetype,
        vibe
    };
}

function calculateTrueAura(followers, following, postCount, avgViews, avgLikes) {
    // --- A. BASELINE AURA ---
    let baseTier = "Low Aura";
    let baseScore = 10;

    if (followers >= 30000) {
        baseTier = "Godly Aura";
        baseScore = 100;
    } else if (followers >= 20000) {
        baseTier = "Intermediate Aura";
        baseScore = 75;
    } else if (followers >= 10000) {
        baseTier = "Good Aura";
        baseScore = 50;
    }

    // --- B. THE "YAPPER" INDEX ---
    const safePosts = postCount > 0 ? postCount : 1;
    const followerPostRatio = followers / safePosts;
    
    let yapperStatus = "Terminal Spammer";
    if (followerPostRatio > 100) yapperStatus = "High Value Poster";
    else if (followerPostRatio > 10) yapperStatus = "Active User";

    // --- C. CONVERSION METRICS ---
    const reachEfficiency = followers > 0 ? (avgViews / followers) * 100 : 0;
    const engagementRate = followers > 0 ? (avgLikes / followers) * 100 : 0;

    // --- D. FINAL SCORE ADJUSTMENT ---
    let finalScore = baseScore;
    let finalTier = baseTier;

    if (engagementRate < 0.1) {
        finalScore = Math.max(0, finalScore - 50);
        finalTier = "Fraudulent Aura (Bot Farm Detected)";
    } else if (reachEfficiency > 150) {
        finalScore = Math.min(100, finalScore + 20);
        finalTier += " (Viral Potential)";
    }

    return {
        tier: finalTier,
        finalScore: finalScore,
        metrics: {
            followerPostRatio: followerPostRatio.toFixed(1),
            reachEfficiency: reachEfficiency.toFixed(1) + "%",
            engagementRate: engagementRate.toFixed(2) + "%",
            yapperStatus: yapperStatus
        }
    };
}

function getVibe(score, er) {
    if (score > 80) return `Aura is immaculate. You have serious motion. Keep mogging the timeline.`;
    if (score < 20 && er < 0.1) return `Absolutely cooked. Bot farm detected. Zero organic motion.`;
    if (score < 20) return `Just another NPC posting into the void. The brainrot is terminal.`;
    if (er > 5) return `Currently mid, but latent potential is high. Lock in and stop glazing.`;
    return `You exist. That's about it. Try posting something based for once.`;
}

function getBullshitColor(v) {
    if (v <= 30) return '#00ff41';
    if (v <= 70) return '#ffd54f';
    return '#ff3333';
}

// === UI RENDERING ===

function addLog(text) {
    return new Promise(resolve => {
        setTimeout(() => {
            const div = document.createElement('div');
            div.className = 'log-entry';
            div.innerText = `> ${text}`;
            logsArea.appendChild(div);
            logsArea.scrollTop = logsArea.scrollHeight;
            resolve();
        }, LOG_DELAY);
    });
}

function renderDossier(data) {
    resultArea.classList.remove('hidden');
    
    const scoreColor = data.finalScore > 50 ? '#00ff41' : '#ff3333';
    const bsColor = getBullshitColor(data.bullshit);
    
    const template = `
<div class="md-code">
[SYSTEM] ANALYSIS COMPLETE
// IDENTITY: <span class="highlight">${data.archetype}</span>
// TIER: <span style="color: ${scoreColor}">${data.tier}</span>
</div>

<div class="dossier-section">
    <div class="dossier-title">BIO-DATA SUMMARY</div>
    <p>"${data.vibe}"</p>
</div>

<div class="dossier-section">
    <div class="dossier-title">// RAW METRICS</div>
    <div class="metric-row">
        <span>TOTAL POSTS:</span>
        <span class="metric-value">${data.posts.toLocaleString()}</span>
    </div>
    <div class="metric-row">
        <span>YAPPER STATUS:</span>
        <span class="metric-value highlight">${data.metrics.yapperStatus}</span>
    </div>
    <div class="metric-row">
        <span>BULLSHIT METER:</span>
        <span class="metric-value highlight" style="color: ${bsColor}">${data.bullshit}</span>
    </div>
</div>

<div class="dossier-section">
    <div class="dossier-title">// DEEP AURA ANALYTICS</div>
    <div class="metric-row">
        <span>CULT STRENGTH (ER):</span>
        <span class="metric-value">${data.metrics.engagementRate || 'n/a'}</span>
    </div>
    <div class="metric-row">
        <span>AURA SCORE:</span>
        <span class="metric-value highlight" style="font-size: 1.2em;">${data.finalScore}/100</span>
    </div>
    
    <div style="margin-top: 15px; border: 1px solid var(--terminal-green); padding: 10px;">
        [#] STATUS: <span class="highlight">${data.finalScore > 50 ? 'MAINTAINING MOTION' : 'OFFICIALLY COOKED'}</span>
    </div>
</div>
<div class="dossier-section">
    <div class="dossier-title">// GROK ROAST</div>
    <div id="grok-output">
        <div class="metric-row"><span>SPIRIT ANIMAL:</span> <span class="metric-value highlight">${(data.grok && (data.grok[";-MEV{'A'}_spirit_"] || data.grok.spirit_animal)) || 'n/a'}</span></div>
        <div class="metric-row"><span>SUMMARY:</span> <span class="metric-value">${(data.grok && data.grok.summary) || 'n/a'}</span></div>
    </div>
</div>
    `;
    
    resultArea.innerHTML = template;
}

function fetchGrok(username) {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
    const apiBase = isLocal ? 'http://localhost:8001' : ''; 
    const url = `${apiBase}/analyze?username=${encodeURIComponent(username)}`;
    fetch(url)
        .then(r => r.json())
        .then(obj => {
            const spirit = obj[";-MEV{'A'}_spirit_"] || obj.spirit_animal || "unknown";
            const summary = obj.summary || "";
            const out = document.getElementById('grok-output');
            if (out) {
                out.innerHTML = `
                <div class="metric-row"><span>SPIRIT ANIMAL:</span> <span class="metric-value highlight">${spirit}</span></div>
                <div class="metric-row"><span>SUMMARY:</span> <span class="metric-value">${summary}</span></div>`;
            }
        })
        .catch(() => {
            const out = document.getElementById('grok-output');
            if (out) {
                out.innerHTML = `
                <div class="metric-row"><span>SPIRIT ANIMAL:</span> <span class="metric-value">n/a</span></div>
                <div class="metric-row"><span>SUMMARY:</span> <span class="metric-value">API offline. Start pythonlogic server.</span></div>`;
            }
        });
}
