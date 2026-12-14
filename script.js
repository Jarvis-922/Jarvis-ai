
const input = document.getElementById("userInput");
const button = document.getElementById("sendButton");
const chat = document.getElementById("chat");

let userName = localStorage.getItem("jarvisName") || "";
let jarvisVoice = null;
let engine = null;
let loading = false;

let conversation = [];

const MODEL_F16 = "SmolLM2-360M-Instruct-q4f16_1-MLC";
const MODEL_F32 = "SmolLM2-360M-Instruct-q4f32_1-MLC";

// VOICE SETUP
function loadJarvisVoice() {
  if (!("speechSynthesis" in window)) return;

  const voices = window.speechSynthesis.getVoices();

  jarvisVoice =
    voices.find(v => v.lang === "en-GB") ||
    voices.find(v => v.default) ||
    voices[0] ||
    null;
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = loadJarvisVoice;
  loadJarvisVoice();
}

// DISPLAY MESSAGES
function addMessage(sender, message) {
  const box = document.createElement("div");

  box.className = sender === "YOU"
    ? "message user"
    : "message jarvis";

  const title = document.createElement("strong");
  title.textContent = sender;

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  box.appendChild(title);
  box.appendChild(paragraph);

  chat.appendChild(box);
  chat.scrollTop = chat.scrollHeight;

  return paragraph;
}

// SPEAK REPLIES
function speakReply(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(message);

  if (jarvisVoice) {
    speech.voice = jarvisVoice;
  }

  speech.rate = 0.95;
  speech.pitch = 0.95;
  speech.volume = 1;

  window.speechSynthesis.speak(speech);
}

// INITIALIZE AI
async function startAI(status) {
  if (engine) return engine;

  if (!navigator.gpu) {
    throw new Error("WebGPU is unavailable in this browser.");
  }

  status.textContent = "Checking GPU compatibility...";

  const adapter = await navigator.gpu.requestAdapter();

  if (!adapter) {
    throw new Error("No compatible GPU adapter found.");
  }

  // Choose the smallest supported model format.
  const supportsF16 = adapter.features.has("shader-f16");

  const selectedModel = supportsF16
    ? MODEL_F16
    : MODEL_F32;

  status.textContent = supportsF16
    ? "Loading lightweight F16 AI..."
    : "Loading compatible F32 AI...";

  // Load WebLLM
  const webllm = await import(
    "https://esm.run/@mlc-ai/web-llm"
  );

  // Create the AI engine
  const newEngine = await webllm.CreateMLCEngine(
    selectedModel,
    {
      initProgressCallback: (progress) => {
        status.textContent =
          progress.text || "Loading JARVIS AI...";
      }
    }
  );

  engine = newEngine;

  status.textContent = "JARVIS AI is online.";

  return engine;
}

// GENERATE AI RESPONSE
async function getAIReply(message, status) {
  const ai = await startAI(status);

  const systemMessage = {
    role: "system",
    content:
      "You are JARVIS, a helpful personal AI assistant. " +
      "Speak naturally with a refined British butler-like personality. " +
      "Be intelligent, polite, concise and honest. " +
      "The user's name is " + (userName || "Sir") + "."
  };

  conversation.push({
    role: "user",
    content: message
  });

  // Keep recent messages to limit unnecessary context.
  const recentMessages = conversation.slice(-8);

  const result = await ai.chat.completions.create({
    messages: [
      systemMessage,
      ...recentMessages
    ],
    temperature: 0.7,
    max_tokens: 120
  });

  const reply =
    result.choices[0].message.content.trim();

  conversation.push({
    role: "assistant",
    content: reply
  });

  return reply;
}

// SEND MESSAGE
async function sendMessage() {
  const message = input.value.trim();

  if (!message || loading) return;

  addMessage("YOU", message);

  input.value = "";

  // Remember user's name when explicitly provided.
  if (message.toLowerCase().startsWith("my name is ")) {
    userName = message.slice(11).trim();

    if (userName) {
      localStorage.setItem("jarvisName", userName);

      const reply =
        "Understood. I shall remember your name, " +
        userName + ".";

      addMessage("JARVIS", reply);
      speakReply(reply);
      return;
    }
  }

  const status = addMessage(
    "JARVIS",
    "Preparing AI systems..."
  );

  loading = true;
  button.disabled = true;

  try {
    const reply = await getAIReply(message, status);

    status.textContent = reply;

    speakReply(reply);

  } catch (error) {
    console.error("JARVIS AI error:", error);

    status.textContent =
      "I encountered an error: " +
      error.message +
      " Please try again.";

  } finally {
    loading = false;
    button.disabled = false;
    input.focus();
  }
}

// ACTIVATE CHAT
if (input && button && chat) {

  button.addEventListener("click", sendMessage);

  input.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      sendMessage();
    }
  });

} else {
  console.error(
    "JARVIS: Required interface elements are missing."
  );
}
