<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- AI calls live in `src/lib/ai.server.ts` (server-only, streamed via Lovable AI Gateway) and are exposed through server functions in `src/lib/recap.functions.ts`; keeps the key and prompts off the client.
- Recap projects remain in browser localStorage (`src/lib/projects.ts`); account sign-in does not sync them across browsers.
- Auth state is provided by `AuthProvider` in the root shell; keep workspace navigation and sign-out driven by the current session.
- Keep the shared post-auth destination in `src/lib/auth.tsx` so account flows stay aligned.
- Auto-Editor UI is isolated into focused dialog tools; pure validation and interchange exports share frame-aligned timing helpers for consistent cut placement.
- Timeline assembly exports preserve source cut lengths at normal speed and use estimated, cut-bounded voiceover references; Python remains the rendering authority for motion, underflow and BGM.
