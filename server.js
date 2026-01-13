const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 8001;

// Enable CORS for all routes
app.use(cors());
app.use(express.json());
// Serve static frontend files
app.use(express.static(__dirname));

// --- 1. CONFIGURATION ---

const XAI_API_KEY = process.env.XAI_API_KEY || "xai-Hfjglg4DbvT1izrpnJbktiaPMy5MgwTVluWJaGG685B7PGebjg10rplqNOukO3Qie6G5vO6FtUS2iy8t"; // Hardcoded fallback based on pythonlogic
const NITTER_INSTANCES = [
    "https://nitter.poast.org",
    "https://nitter.privacydev.net",
    "https://nitter.woodland.cafe",
    "https://nitter.dafradio.net",
    "https://nitter.net",
    "https://n.opnxng.com",
    "https://nitter.fdn.fr",
    "https://nitter.soopy.moe",
    "https://nitter.lucabased.xyz",
    "https://nitter.moomoo.me"
];

const USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:123.0) Gecko/20100101 Firefox/123.0",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
];

// --- 2. HELPER FUNCTIONS ---

function toInt(str) {
    if (!str) return 0;
    str = str.toString().trim().replace(/,/g, '');
    const match = str.match(/^([0-9]+(?:\.[0-9]+)?)([KkMm])?$/);
    if (match) {
        let num = parseFloat(match[1]);
        const suf = match[2];
        if (suf) {
            if (suf.toLowerCase() === 'k') num *= 1000;
            if (suf.toLowerCase() === 'm') num *= 1000000;
        }
        return Math.floor(num);
    }
    const digits = str.replace(/[^0-9]/g, '');
    return digits ? parseInt(digits, 10) : 0;
}

function extractUsername(input) {
    input = input.trim();
    if (input.startsWith('http://') || input.startsWith('https://')) {
        try {
            const url = new URL(input);
            const pathParts = url.pathname.split('/').filter(p => p);
            if (pathParts.length > 0) {
                return pathParts[pathParts.length - 1].replace('@', '');
            }
        } catch (e) {
            // Invalid URL, fall through
        }
    }
    return input.replace('@', '');
}

// --- 3. CORE LOGIC ---

async function getXMetrics(username) {
    const u = username;
    // Shuffle instances
    const instances = [...NITTER_INSTANCES].sort(() => 0.5 - Math.random());
    
    let followers = 0;
    let following = 0;
    let posts = 0;
    let likes = [];

    for (const base of instances) {
        try {
            const userAgent = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
            const response = await axios.get(`${base}/${u}`, {
                headers: {
                    'User-Agent': userAgent,
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Upgrade-Insecure-Requests': '1'
                },
                timeout: 6000,
                validateStatus: status => status === 200
            });

            const html = response.data;
            const $ = cheerio.load(html);

            // Scrape Stats
            // Try different selectors as Nitter themes vary
            const followersText = 
                $('.profile-stat-num').eq(2).text() || // Often 3rd item
                $('li.followers .profile-stat-num').text() ||
                $('span[title*="Followers"]').text() ||
                '';
            
            const followingText = 
                $('.profile-stat-num').eq(1).text() || 
                $('li.following .profile-stat-num').text() ||
                '';
            
            const postsText = 
                $('.profile-stat-num').eq(0).text() || 
                $('li.posts .profile-stat-num').text() ||
                '';

            // If index-based failed, try finding by label (more robust)
            // Note: Nitter HTML structure can be tricky, regex fallback is good
            
            // Regex Fallbacks (copied from Python logic)
            const m1 = html.match(/profile-stat-num">([^<]+)<\/span>\s*<span class="profile-stat-name">Followers/) ||
                       html.match(/Followers<\/span>.*?profile-stat-num">([^<]+)<\/span>/s) ||
                       html.match(/title="([0-9,]+) Followers"/);
            
            if (m1) followers = toInt(m1[1]);
            else followers = toInt(followersText);

            const m2 = html.match(/profile-stat-num">([^<]+)<\/span>\s*<span class="profile-stat-name">Following/) ||
                       html.match(/Following<\/span>.*?profile-stat-num">([^<]+)<\/span>/s) ||
                       html.match(/title="([0-9,]+) Following"/);
            
            if (m2) following = toInt(m2[1]);
            else following = toInt(followingText);

            const m3 = html.match(/profile-stat-num">([^<]+)<\/span>\s*<span class="profile-stat-name">Tweets/) ||
                       html.match(/Tweets<\/span>.*?profile-stat-num">([^<]+)<\/span>/s);
            
            if (m3) posts = toInt(m3[1]);
            else posts = toInt(postsText);

            // Scrape Likes (Engagement)
            const likeElements = $('.icon-heart').parent().text().trim(); // Rough approach
            
            // Better approach: iterate over tweets
            $('.timeline-item').each((i, el) => {
                if (i >= 15) return; // Limit to 15
                const likeTxt = $(el).find('.icon-heart').parent().text().trim();
                if (likeTxt) {
                    const val = toInt(likeTxt);
                    if (val >= 0) likes.push(val);
                }
            });

            // If cheerio didn't find likes, try regex
            if (likes.length === 0) {
                const likesMatches = [...html.matchAll(/icon-heart.*?<\/span>\s*<span class="tweet-stat">([^<]+)<\/span>/gs)];
                for (const lm of likesMatches.slice(0, 15)) {
                    likes.push(toInt(lm[1]));
                }
            }

            if (followers > 0) break; // Success
        } catch (e) {
            // Continue to next instance
            continue;
        }
    }

    // Fallback/Inference
    const avgLikes = likes.length > 0 ? Math.floor(likes.reduce((a, b) => a + b, 0) / likes.length) : 0;

    // Inference Logic
    if (followers === 0 && avgLikes > 0) {
        followers = Math.floor(avgLikes * 33); // 3% engagement rate inference
    }

    const avgReach = avgLikes ? Math.floor(avgLikes * 35) : Math.floor(followers * 0.4);
    const er = followers > 0 ? (avgLikes / followers * 100) : 0.0;

    return {
        username: u,
        followers,
        following,
        post_count: posts,
        avg_views: avgReach,
        avg_likes: avgLikes,
        engagement_rate: parseFloat(er.toFixed(2))
    };
}

function calculateTrueAura(followers, following, postCount, avgViews, avgLikes) {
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

    const safePosts = postCount > 0 ? postCount : 1;
    const followerPostRatio = followers / safePosts;

    let yapperStatus = "Terminal Spammer";
    if (followerPostRatio > 100) yapperStatus = "High Value Poster";
    else if (followerPostRatio > 10) yapperStatus = "Active User";

    const reachEfficiency = followers > 0 ? (avgViews / followers) * 100 : 0;
    const engagementRate = followers > 0 ? (avgLikes / followers) * 100 : 0;

    let finalAuraScore = baseScore;

    if (engagementRate < 0.1) {
        if (engagementRate === 0.0 && followers > 5000) {
            baseTier += " (Data Unverified)";
            finalAuraScore = Math.max(10, finalAuraScore - 10);
        } else if (followers === 0 && following === 0) {
            baseTier = "Data Unavailable (Profile Protected/Error)";
            finalAuraScore = 0;
        } else {
            finalAuraScore = Math.max(0, finalAuraScore - 50);
            baseTier = "Fraudulent Aura (Bot Farm Detected)";
        }
    } else if (reachEfficiency > 150) {
        finalAuraScore = Math.min(100, finalAuraScore + 20);
        baseTier += " (Viral Potential)";
    }

    return {
        tier: baseTier,
        final_score: finalAuraScore,
        metrics: {
            followerPostRatio: parseFloat(followerPostRatio.toFixed(1)),
            reachEfficiency: `${reachEfficiency.toFixed(1)}%`,
            engagementRate: `${engagementRate.toFixed(2)}%`,
            yapperStatus: yapperStatus
        }
    };
}

async function analyzeWithGrok(metrics) {
    if (!XAI_API_KEY) {
        return {
            ";-MEV{'A'}_spirit_": "Keyless Llama",
            "summary": "API key missing. Provide XAI_API_KEY to enable analysis. No cap."
        };
    }

    const systemPrompt = 
        "Act as a FUNKY, Gen-Z social media critic. Analyze the numeric data provided. " +
        "Return only a strict JSON object with keys \";-MEV{'A'}_spirit_\" and \"summary\". " +
        "The summary must be 2-3 sentences, edgy, punchy, Gen-Z slang, lightly roasting based on follower/following ratio. " +
        "Do not include code fences or extra text.";

    try {
        const response = await axios.post("https://api.x.ai/v1/chat/completions", {
            model: "grok-4-latest",
            temperature: 0.7,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: JSON.stringify(metrics) }
            ]
        }, {
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${XAI_API_KEY}`
            },
            timeout: 30000
        });

        const content = response.data.choices[0].message.content;
        try {
            return JSON.parse(content);
        } catch (e) {
            const match = content.match(/\{[\s\S]*\}/);
            if (match) {
                return JSON.parse(match[0]);
            }
            return {
                ";-MEV{'A'}_spirit_": "Parsing Possum",
                "summary": "Response was not strict JSON. Still cooked and vibey, no cap."
            };
        }
    } catch (e) {
        console.error("Grok API Error:", e.message);
        return {
            ";-MEV{'A'}_spirit_": "Timeout Tortoise",
            "summary": "API error. Touch grass and retry; the vibes will return."
        };
    }
}

// --- 4. API ENDPOINTS ---

app.get('/analyze', async (req, res) => {
    const usernameInput = req.query.username;
    if (!usernameInput) {
        return res.status(400).json({ error: "Username required" });
    }

    const username = extractUsername(usernameInput);
    console.log(`[>] Analyzing @${username}...`);

    try {
        const raw = await getXMetrics(username);
        const aura = calculateTrueAura(
            raw.followers,
            raw.following,
            raw.post_count,
            raw.avg_views,
            raw.avg_likes
        );
        
        const grok = await analyzeWithGrok({
            username: raw.username,
            followers: raw.followers,
            following: raw.following,
            avg_reach: raw.avg_views,
            engagement_rate: raw.engagement_rate
        });

        res.json({ raw, aura, grok });
    } catch (e) {
        console.error("Analysis Error:", e);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Test with: http://localhost:${PORT}/analyze?username=elonmusk`);
});
