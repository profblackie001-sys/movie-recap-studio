# Movie Recap Studio

Build a professional Movie Recap Studio web app inspired by RecapGen, designed specifically for movie recap creators.

Key requirements:
1. Movie Recommendation & Discovery Engine:
- Suggest trending movies, hidden gems, high-concept thrillers, survival plots, and cult classics ideal for movie recaps.
- Display movie poster, title, release year, genres, plot summary, recap potential score, and hook explanation.
- One-click "Create Recap for This Movie" to pre-fill the studio.
- Also allow manual search by movie title or pasting plot / subtitle (.srt) text.

2. Dual Format Support:
- Long-Form YouTube Mode (8–15 min): full story recap structured across narrative chapters (hook, escalation, twists, climax, resolution), target word count ~1,200–2,200 words, and detailed scene breakdowns.
- Shorts / TikTok Mode (30–60s): fast cliffhanger or insane hook script (~100–140 words) with rapid 2–4 second visual scene cues.
- "Extract Shorts" action on long-form recaps to instantly generate 2–3 viral 60-second Short scripts from peak moments.

3. Recap Script Generator (No built-in voiceover needed):
- Generates clean narration scripts formatted into numbered scene blocks.
- Word count and estimated voice reading time counters.
- Single-click "Copy Script for Voiceover" button so the user can easily paste into external voice generators (like ElevenLabs).

4. Scene-by-Scene Cut Guide:
- Precise visual cues and scene descriptions matching each paragraph of the narration script.
- Estimated movie timecode markers and clip duration recommendations for video editors (CapCut, Premiere, DaVinci).

5. YouTube Packaging & Metadata:
- High-CTR click-worthy title suggestions.
- SEO video description with spoiler warnings and chapter timestamps.
- Video tags and hashtags tailored for recap channels.

6. Projects & History Dashboard:
- Save and organize recaps by project / movie title to edit or review anytime.
- Export timeline / script as text or Markdown.

Design:
A sleek, modern, high-end dark studio aesthetic (clean slate/charcoal tones, subtle accents, responsive layout, intuitive side-by-side script and cut guide views).

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/50b80761-6f96-4868-aef1-ec7919c6db3a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
