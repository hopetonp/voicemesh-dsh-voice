# DeepSeek Harness Two-Way Voice by Hopeton

VoiceMesh adds live, bidirectional voice to DeepSeek Harness. Choose a realtime speech provider, or use a pipeline that combines speech recognition, a conversational model, and speech synthesis.

## Installation

### Find it in Discover

In DeepSeek Harness, enable **Experimental plugins → Custom plugin markets**. Open **Plugins → Discover → Add index source** and enter:

```text
https://raw.githubusercontent.com/hopetonp/voicemesh-dsh-voice/main/market/index.json
```

Open the VoiceMesh card to install the current beta.

### In the app (Web or Desktop)

Open **Plugins → Add plugin** in DeepSeek Harness, enter `@voicemesh/dsh-voice@0.1.0-beta.25`, and install it. Restart DeepSeek Harness, then enable **Voice Conversation by Hopeton** in **Plugins** and open its settings editor. Registry installs show newer versions under **Versions**; select **Show prereleases** for beta updates.

### Optional terminal setup for Web

If you manage the Web profile from a terminal, install the same package with:

```sh
dsh plugin --profile web add @voicemesh/dsh-voice@0.1.0-beta.25
```

Restart the Web profile after installing or updating the plugin.

### Install from GitHub (Web or Desktop)

In DeepSeek Harness, open **Plugins → Add plugin** and paste either the repository URL or the prebuilt release package URL:

```text
https://github.com/hopetonp/voicemesh-dsh-voice
https://github.com/hopetonp/voicemesh-dsh-voice/releases/download/v0.1.0-beta.25/voicemesh-dsh-voice-0.1.0-beta.25.tgz
```

The GitHub and npm installation commands above target beta.25.

Install it, restart Harness, then enable **Voice Conversation by Hopeton** in **Plugins**.

To have an AI agent install it on your computer, give it this request:

> Read https://github.com/hopetonp/voicemesh-dsh-voice/blob/main/INSTALL_WITH_AGENT.md. Download the prebuilt plugin from the GitHub release, verify its checksum, install it in my DeepSeek Harness Web or Desktop app, and confirm that its settings editor opens. Do not build from source.

Harness voice input may remain enabled alongside Voice Conversation for back-channel speech.

## Set up voice

The editor has **General**, **Voice provider**, and **Conversation** areas. Choose realtime speech or a pipeline, then select its providers and models. Save provider API keys through the editor's connection settings. If a key is missing when you start voice chat, **Go to setup** opens the VoiceMesh setup form.

For DeepSeek pipeline synthesis, choose DeepSeek, then select Stella or Tide. It uses the Harness DeepSeek API-key reference from `llm-deepseek.apiKeyEnv` (default `DEEPSEEK_API_KEY`). Save the optional dedicated TTS key only to override that reference; removing the override returns to the Harness key. DeepSeek account sign-in alone does not provide an API key for TTS.

Realtime model choices are fetched for the saved provider key. Switching providers reloads the available models. Select **Gemini Live Duplex** as a separate speech provider; it uses the saved Gemini key and has its own model and voice choices.

When asked to identify itself, the voice assistant names its VoiceMesh version, active speech provider, and selected voice.

The STS connection test starts and closes a normal voice call for the open chat. The audio-and-tools test asks you to speak a one-time code and checks for a real tool result and completed speech playback; it requires a microphone, an unmuted voice speaker, and provider access. Both tests leave an existing voice call alone.

If voice cannot find an audio input, it shows “No microphone found. Connect or enable a microphone, then try again.” Microphone permission, device availability, and unsupported audio formats have separate messages.

Gemini Live Duplex accepts live audio and tool results but not injected text turns. Its connection test is available; the audio-and-tools test is unavailable. Coding task completions and panel read-back are spoken through Gemini synthesis using the selected voice. Duplex uses a larger audio playback buffer to smooth short delivery gaps.

The live STS, pipeline TTS, and voice preview routes support the owner-authenticated upgrade API in Desktop 0.3.0-rc.1. The pipeline STT routes have not been verified with 0.3.0-rc.1.

In **Conversation**, enable **Plain-language summaries** to have coding results explained in everyday language. The preference applies to pipeline and live voice and is off by default.

With GPT Live, enable **Ask before starting work while agent is busy** to choose whether a coding request waits in the queue or runs in parallel. It is off by default.

The quick voice picker can show favorites only, falling back to voices matching the app language when no favorites are available.

Detailed voice picker filters are saved separately for each provider and mode.

## Supported provider choices

| Mode | Current choices |
| --- | --- |
| Realtime speech | GPT Live, OpenAI Realtime, Gemini Live, Gemini Live Duplex, and xAI Grok. The selected provider handles the live speech conversation. |
| Pipeline speech recognition | Local Vosk or Parakeet; Deepgram, Grok, OpenAI, Gemini, or Fish Audio. |
| Pipeline speech synthesis | Local Kokoro; Deepgram, DeepSeek TTS (Stella or Tide), Grok, OpenAI, Gemini, or Fish Audio. |
| Pipeline conversational model | A model already configured in Harness, or an OpenAI-compatible endpoint. Endpoint presets include DeepSeek, OpenAI, Grok, Gemini, Groq, Mistral, and OpenRouter; a manual endpoint is also available. |

The model and voice lists depend on the selected provider and its current configuration. DeepSeek is available as a pipeline conversational model and as a TTS provider; its Stella and Tide voice catalog is documented in the [DeepSeek TTS guide](https://api-docs.deepseek.com/guides/tts/). It is not a realtime speech provider.

VoiceMesh does not download local pipeline speech models automatically. Install a model pack through the setup flow; VoiceMesh selects an installed model or voice when the saved choice is unavailable. A local speech-recognition or synthesis engine does not make the selected conversational model local.

### Windows GPU for local speech (beta.22 and later)

Local Parakeet, Kokoro, and wake detection use CPU unless a compatible Windows x64 CUDA runtime is installed. After installing a local model, run this in PowerShell to download and verify the pinned [sherpa-onnx v1.13.8 CUDA 13 runtime](https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.13.8):

```powershell
$runtime = Join-Path $HOME '.dsh\voice\runtime'
python (Join-Path $runtime 'scripts\enable_cuda.py') $runtime
```

The archive does not include NVIDIA's CUDA 13 and cuDNN 9 libraries; those must also be available on the Windows `PATH`. Restart Harness after installation. Parakeet, Kokoro, and wake detection then select CUDA automatically; Vosk remains on CPU. Set `VOICEMESH_LOCAL_PROVIDER=cpu` in the Harness environment to force CPU, or `cuda` to report a missing overlay instead of using CPU.

With **Embedded with orb**, the chat composer shows a voice control for an empty draft and Send while text is present. Live voice status and mute controls stay below the composer, including while Harness voice input is active. Live transcript fragments from one exchange stay in one row per speaker, even when the speakers' fragments interleave. When speech starts a coding task, chat shows the task message once.

In **General**, **Voice panel** is the default voice interface above the composer. It grows with the current transcript by default; turn off **Auto-size voice panel** to keep a fixed height. Its gradient responds to microphone or playback audio. Pipeline speech text appears before playback and brightens as audio plays. With the panel expanded, live speech moves into chat history when the speaker changes or the call ends; with it minimized, speech updates in history as it is spoken. Choose **Embedded with orb** for the compact voice interface.

To remove the plugin in Web or Desktop, open **Plugins**, uninstall it, and restart.

## Build from source

The release build needs VoiceMesh Composer and a compatible Harness checkout containing the voice client and host packages. The Harness commit used for this beta is not available in the public upstream repository, so a fresh public clone cannot reproduce the package. Install the prebuilt npm package or GitHub release asset above.

## Security

DeepSeek Harness stores your provider keys. The settings editor tells you if a key is saved without showing the key. The providers you choose receive the audio or text needed for voice chat.

## Licenses

The package includes a generated inventory of bundled third-party license texts. See [license](LICENSE), [notices](NOTICE), and [Composer license](LICENSE-COMPOSER).

## Author

Maintained by [Hopeton Palmer](https://github.com/hopetonp). Built on DeepSeek Harness and VoiceMesh Composer.
