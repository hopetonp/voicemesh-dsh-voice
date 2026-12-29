# Changelog

## Unreleased

## 0.1.0-beta.25

- Keep Gemini Live Duplex's coding results and spoken-turn status aligned after tool handoffs.
- Smooth Gemini Live Duplex playback with a larger audio buffer.
- Fix Gemini Live voice discovery after its documentation URL and format changed.
- Add a favorites-only quick voice picker with an app-language fallback; keep detailed picker filters across sessions.
- Remove the quick picker's orb icon and move its favorites control beside the full voice browser link.

## 0.1.0-beta.24

- Keep Gemini Live Duplex's spoken caption and Speaking status aligned with audible playback, including silent output.
- Include the corrected npm, GitHub, and agent installation instructions.

## 0.1.0-beta.23

- Correct the npm, GitHub, and agent install instructions to point to the current beta.

## 0.1.0-beta.22

- Add local wake detection and reject silent or tool-call drafts before spoken final answers.
- Add optional CUDA acceleration for local Parakeet recognition, Kokoro synthesis, and wake detection on Windows. When the CUDA runtime is not installed, these continue to use the CPU. CUDA is expected to work but has not been tested.

## 0.1.0-beta.19

- Restore live STS voice startup with Desktop 0.3.0-rc.1 authentication and Session records.
- Test normal voice startup and use a spoken one-time code to check actual tool execution and completed playback.
- Keep existing voice calls intact during diagnostics and handle cancelled transcript cleanup.

## 0.1.0-beta.18

- Apply saved voice interface defaults consistently to the settings editor, panel, orb, and transcript history.

## 0.1.0-beta.17

- Add the Voice panel interface with auto-size, playback animation, and live captions.
- Keep voice transcripts in speaker order and move them to chat history as turns finish.
- Add an optional GPT Live choice to queue new work or start a parallel subagent while the coding agent is busy.
- Fix voice connection startup when the busy-agent option is enabled.

## 0.1.0-beta.16

- Keep live voice status and mute controls visible while Harness voice input is active.

## 0.1.0-beta.15

- Route pipeline streaming speech synthesis to the Harness host in Desktop.

## 0.1.0-beta.14

- Use the configured Harness DeepSeek API-key reference for TTS unless a dedicated TTS override is saved.
- Show whether TTS uses the Harness key or the dedicated override, and allow removing the override.

## 0.1.0-beta.12

- Coalesce cumulative provider input transcripts across item IDs into one chat bubble, resetting at each assistant response.

## 0.1.0-beta.11

- Keep voice transcripts as ignorable Session records so Harness rc.5 can reopen sessions after voice history is written.
- Preserve one chat bubble per utterance when partial and repeated final transcript records are replayed.
