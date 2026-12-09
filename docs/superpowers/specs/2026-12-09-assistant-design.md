# Monetra assistant design

## Scope

Signed-in users can ask about using Monetra and about their own wallet balances, income, and spending. The first release supports app help, active wallet balances, and the supported report periods. It can ask for a missing detail and explain when a question falls outside the information it can verify. Chat is read-only and conversation history lasts for the current app session.

## Approaches

- **Verified answers.** An AI model interprets the question into a validated intent. Monetra composes the answer from its guide or existing account calculations. This limits replies to supported facts and keeps account records inside Monetra. The user chose this approach.
- **AI-written answers.** A model could receive guide excerpts and account summaries and compose a more flexible response. This would share account summaries with the provider and give the model control over factual wording.

## Answer behavior

- Share the relevant facts with the existing in-app Guide so help answers and guide text can stay in sync. Link to the Guide or the relevant feature page.
- Use the authenticated session and existing wallet and report logic to calculate amounts. Display the relevant date range or wallet scope and link to the corresponding page.
- Validate the model output against an allowlist of supported intents and arguments. The model receives the user's question and bounded question context. Monetra keeps account records and generated account replies on its side of the provider boundary. A user's typed question may itself contain personal information.
- Ask for clarification when a period, wallet, or question is ambiguous. Show a clear message for unsupported questions and a retryable error for a temporary service failure. Provide starter questions that work through the same verified answer flow.
- Respect Monetra's balance privacy setting in the chat and keep the assistant read-only.

## Interface and verification

Use a compact chat launcher in the signed-in app shell. Open a conversation panel on desktop and fit it above the mobile navigation and safe area. Reuse Monetra's Vietnamese labels, accent colors, and light and dark themes. Support visible focus, keyboard dismissal, an accessible message area, and explicit loading and error states.

Check supported and unsupported questions, authenticated account scoping, consistency with wallet and report figures, balance privacy, and the rendered conversation at desktop and mobile sizes.
