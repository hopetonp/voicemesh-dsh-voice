# Changelog

## Unreleased

- Prepare the public Harness integration repository and bundled-Composer distribution workflow.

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
