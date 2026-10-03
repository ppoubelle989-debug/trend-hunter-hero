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

- Keep the TikTok analysis home at `/` client-gated by verified account identity, while `/login` stays public for email and Google callbacks; this prevents anonymous analysis and preserves OAuth consent redirects.
- Store editable display names in the existing user-owned `profiles` row and never overwrite them during cloud sync; this keeps account identity stable across devices.
- Keep account editing and sign-out available in Settings, reusing the user-owned `profiles` row and verified auth session; this gives users one stable place to manage identity without exposing account controls to anonymous visitors.
- Keep cloud sync in the root client component and preserve per-account ownership when reconciling local and remote data; this avoids losing unsynced analyses or importing another account's data.
