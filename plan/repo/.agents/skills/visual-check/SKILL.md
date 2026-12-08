---
name: visual-check
description: Verify the exact changed presentation states with screenshots and fixtures.
---

1. Use the named fixture and target resolution from the brief or UI-990. Render the changed state and exercise only the required interaction.
2. Run the relevant `npm run e2e -- --grep <WP-ID>` tests. Attach screenshots named for the screen, fixture and resolution; explain what each shows.
3. Call out visual evidence you could not gather and follow TEST-870 before changing baselines.
