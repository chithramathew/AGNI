# Export compliance

`ITSAppUsesNonExemptEncryption = false` in `Resources/Info.plist`.

| Question | Answer |
| --- | --- |
| Does the app use encryption? | Yes, only HTTPS/TLS via Apple's networking stack and Firebase SDKs |
| Is it exempt? | Yes — standard, OS-provided encryption for authentication and data transport |
| Custom or proprietary cryptography? | No |
| Does it use encryption for anything other than authentication/transport? | No |
| CCATS / ERN required? | No |

This keeps the app on the "exempt" path in App Store Connect, so no annual
self-classification report is required beyond the standard declaration.

Re-check if any of the following are added later: end-to-end encrypted sync,
encrypted local database (SQLCipher), or a custom key-exchange protocol. Any of
those changes the answer.
