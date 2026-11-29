# MHN GPT AI

Build a next-generation, premium AI chatbot web application named "MHN GPT" that looks even more professional, aesthetic, and features better animations than ChatGPT or Claude. Use a futuristic, ultra-modern dark theme.



Detailed UI/UX & Animation Requirements:

1. Cinematic Onboarding Experience:

- First, display a stunning animated loading screen with a pulsing or glowing "MHN GPT" logo transition.

- Next, fade into a beautifully designed onboarding modal asking for the user's name: "Welcome to MHN GPT. What is your name?".

- When they enter their name, trigger a smooth particle-fade or slide transition that reveals the main interface, and have the AI greet them instantly by name in the chat window.



2. Premium Layout (Better than ChatGPT):

- Background: Deep obsidian/midnight black with subtle, glowing neon gradients (cyan/purple) floating in the background.

- Sidebar: Sleek glassmorphic (frosted glass) design. Contains "+ New Chat", scrollable "Chat History" cards with hover glow, and user profile management at the bottom.

- Main Chat Screen: Clean, centered layout with large typography. When empty, show "MHN GPT" with a grid of professional "Suggested Prompts/Capabilities" cards that look highly modern.

- Sticky Input Dock: A floating, glowing input bar at the bottom with smooth focus rings, microphone icon, attachment clip, and an animated send button that transforms on hover.



3. Advanced Interactivity & States:

- Message Feed: User messages slide in smoothly from the right, and AI responses fade in gracefully from the left.

- Typing Indicator: While waiting for the API, show a custom, futuristic pulsing waveform or an elegant multi-dot bouncing animation.

- Text Rendering: Full Markdown support including beautifully formatted code syntax highlighting (with a 'Copy Code' button), bold formatting, lists, and tables.



4. Core Logic & API Integration:

- The system must store the user's name in state and context so the conversation feels personalized.

- Connect the input form to fetch data from this specific Flask endpoint: 

  http://10.249.248.203:5000/ai?prompt=

- Ensure the base URL is isolated in a single config variable so I can easily swap it with a public URL (like Ngrok or VPS) later.



Apply high-end Framer-motion style transitions, micro-interactions on every button, and a flawless responsive design for

 both mobile and desktop.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://mhngpt.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a1218706-223f-44a4-8222-e3c59b919ea4).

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
