
window.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  const chat = $("chat");
  const message = $("message");
  const status = $("status");
  const workspace = $("workspace");
  const workspaceTitle = $("workspaceTitle");
  const workspaceContent = $("workspaceContent");

  const WORKER_URL =
    "https://jarvis-ai.j28857176.workers.dev";

  let cameraStream = null;
  let facingMode = "environment";
  let capturedImage = null;
  let recognition = null;

  let memories = load("jarvisMemories", []);
  let missions = load("jarvisMissions", []);

  function load(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function setStatus(text) {
    status.textContent = text;
    $("systemStatus").textContent = text;
  }

  function showMessage(text) {
    chat.textContent = text;
  }

  function appendMessage(text) {
    chat.textContent += "\n\n" + text;
    chat.scrollTop = chat.scrollHeight;
  }

  // CLOCK

  function updateClock() {
    $("clock").textContent =
      new Date().toLocaleTimeString();
  }

  updateClock();
  setInterval(updateClock, 1000);

  // AI CHAT

  async function sendMessage() {
    const text = message.value.trim();
    if (!text) return;

    message.value = "";
    appendMessage("YOU: " + text);
    setStatus("JARVIS THINKING...");

    $("waveform").textContent = "PROCESSING...";

    try {
      const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ message: text })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.reply || "Server error " + response.status);
      }

      const reply = data.reply || "No reply received.";

      appendMessage("JARVIS: " + reply);

      if (data.audio) {
        const audio = new Audio(
          "data:audio/mp3;base64," + data.audio
        );

        audio.onplay = () => {
          $("waveform").textContent = "〰 〰 〰 〰 〰";
        };

        audio.onended = () => {
          $("waveform").textContent = "〰 〰 〰 〰 〰";
        };

        await audio.play();
      }

      setStatus("SYSTEM ONLINE");

    } catch (error) {
      console.error(error);
      appendMessage("JARVIS ERROR: " + error.message);
      setStatus("CONNECTION ERROR");
    }
  }

  $("chatForm").addEventListener("submit", event => {
    event.preventDefault();
    sendMessage();
  });

  // MICROPHONE

  function listen() {
    const Recognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!Recognition) {
      setStatus("MIC NOT SUPPORTED");
      return;
    }

    if (recognition) {
      recognition.abort();
    }

    recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    setStatus("LISTENING...");

    recognition.onresult = event => {
      message.value =
        event.results[0][0].transcript;

      sendMessage();
    };

    recognition.onerror = event => {
      setStatus("MIC ERROR: " + event.error);
    };

    recognition.onend = () => {
      if (status.textContent === "LISTENING...") {
        setStatus("SYSTEM ONLINE");
      }
    };

    try {
      recognition.start();
    } catch (error) {
      setStatus("MIC ERROR");
    }
  }

  $("micButton").addEventListener("click", listen);

  // CAMERA

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("CAMERA NOT SUPPORTED");
      return;
    }

    try {
      stopCamera();

      cameraStream =
        await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });

      const video = $("cameraVideo");

      if (!video) return;

      video.srcObject = cameraStream;
      await video.play();

      $("cameraStatus").textContent = "ACTIVE";
      $("visionStatus").textContent = "ACTIVE";
      setStatus("CAMERA ACTIVE");

    } catch (error) {
      console.error(error);
      setStatus("CAMERA ERROR: " + error.message);
    }
  }

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      cameraStream = null;
    }

    $("cameraStatus").textContent = "OFFLINE";
    $("visionStatus").textContent = "STANDBY";
  }

  async function flipCamera() {
    facingMode =
      facingMode === "environment"
        ? "user"
        : "environment";

    await startCamera();
  }

  function capturePhoto() {
    const video = $("cameraVideo");

    if (!video || !video.videoWidth) {
      setStatus("ACTIVATE CAMERA FIRST");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0);

    capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    $("cameraPreview").src = capturedImage;
    $("cameraPreview").style.display = "block";

    setStatus("IMAGE CAPTURED");
  }

  // CAMERA PANEL

  function renderVision() {
    workspaceTitle.textContent = "JARVIS VISION";

    workspaceContent.innerHTML = `
      <h3>LIVE CAMERA FEED</h3>

      <video
        id="cameraVideo"
        class="camera-video"
        autoplay
        playsinline
        muted>
      </video>

      <div class="main-controls">
        <button id="startCamera">ACTIVATE CAMERA</button>
        <button id="flipCamera">FLIP CAMERA</button>
        <button id="capturePhoto">CAPTURE</button>
        <button id="stopCamera">STOP CAMERA</button>
      </div>

      <h3>CAPTURED IMAGE</h3>
      <img id="cameraPreview"
        class="camera-preview"
        alt="Captured camera image"
        style="display:none">

      <p id="visionHelp">
        Camera preview and image capture are available.
        AI image understanding requires a vision-enabled
        Cloudflare Worker connection.
      </p>

      <button id="analyzePhoto">ASK JARVIS ABOUT IMAGE</button>
    `;

    $("startCamera").onclick = startCamera;
    $("flipCamera").onclick = flipCamera;
    $("capturePhoto").onclick = capturePhoto;
    $("stopCamera").onclick = stopCamera;

    $("analyzePhoto").onclick = () => {
      if (!capturedImage) {
        setStatus("CAPTURE AN IMAGE FIRST");
        return;
      }

      alert(
        "Your picture is captured. Next we need to add image analysis to your Cloudflare Worker and connect a vision-capable AI model."
      );
    };
  }

  // MEMORY

  function renderMemory() {
    workspaceTitle.textContent = "JARVIS MEMORY";

    workspaceContent.innerHTML = `
      <h3>SAVED INFORMATION</h3>
      <input id="memoryInput"
        placeholder="What should JARVIS remember?">

      <button id="saveMemory">SAVE MEMORY</button>
      <div id="memoryList"></div>
    `;

    function refresh() {
      $("memoryCount").textContent =
        memories.length + " SAVED NOTES";

      $("memoryList").replaceChildren();

      if (!memories.length) {
        $("memoryList").textContent = "No saved memories.";
      }

      memories.forEach((note, index) => {
        const item = document.createElement("div");
        item.className = "info-line";

        const label = document.createElement("span");
        label.textContent = note;

        const remove = document.createElement("button");
        remove.textContent = "DELETE";

        remove.onclick = () => {
          memories.splice(index, 1);
          save("jarvisMemories", memories);
          refresh();
        };

        item.append(label, remove);
        $("memoryList").append(item);
      });
    }

    $("saveMemory").onclick = () => {
      const value = $("memoryInput").value.trim();
      if (!value) return;

      memories.push(value);
      save("jarvisMemories", memories);
      $("memoryInput").value = "";
      refresh();
    };

    refresh();
  }

  // MISSION CONTROL

  function renderMissions() {
    workspaceTitle.textContent = "MISSION CONTROL";

    workspaceContent.innerHTML = `
      <h3>CREATE MISSION</h3>
      <input id="missionInput"
        placeholder="Enter a mission or task">

      <button id="addMission">CREATE MISSION</button>
      <div id="missionList"></div>
    `;

    function refresh() {
      $("missionPreview").textContent =
        missions.length
          ? missions.length + " ACTIVE MISSIONS"
          : "NO ACTIVE MISSIONS";

      $("missionList").replaceChildren();

      if (!missions.length) {
        $("missionList").textContent = "No missions yet.";
      }

      missions.forEach((mission, index) => {
        const item = document.createElement("div");
        item.className = "info-line";

        const label = document.createElement("span");
        label.textContent =
          (mission.done ? "✓ " : "◈ ") + mission.name;

        const complete = document.createElement("button");
        complete.textContent =
          mission.done ? "REOPEN" : "DONE";

        complete.onclick = () => {
          missions[index].done = !missions[index].done;
          save("jarvisMissions", missions);
          refresh();
        };

        const remove = document.createElement("button");
        remove.textContent = "DELETE";

        remove.onclick = () => {
          missions.splice(index, 1);
          save("jarvisMissions", missions);
          refresh();
        };

        item.append(label, complete, remove);
        $("missionList").append(item);
      });
    }

    $("addMission").onclick = () => {
      const value = $("missionInput").value.trim();
      if (!value) return;

      missions.push({
        name: value,
        done: false
      });

      save("jarvisMissions", missions);
      $("missionInput").value = "";
      refresh();
    };

    refresh();
  }

  // SYSTEM MONITOR

  function renderMonitor() {
    workspaceTitle.textContent = "SYSTEM DIAGNOSTICS";

    workspaceContent.innerHTML = `
      <div class="info-line">
        INTERFACE <span>ONLINE</span>
      </div>
      <div class="info-line">
        CLOUDFLARE WORKER <span>CONFIGURED</span>
      </div>
      <div class="info-line">
        GROQ AI <span>CONFIGURED</span>
      </div>
      <div class="info-line">
        FISH AUDIO <span>CONFIGURED</span>
      </div>
      <div class="info-line">
        CAMERA <span id="monitorCamera">OFFLINE</span>
      </div>
      <p>Connection labels show configuration,
      not a live server health check.</p>

      <button id="testWorker">TEST AI CONNECTION</button>
    `;

    $("monitorCamera").textContent =
      cameraStream ? "ACTIVE" : "OFFLINE";

    $("testWorker").onclick = async () => {
      setStatus("TESTING CONNECTION...");

      try {
        const response = await fetch(WORKER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: "Reply with the words JARVIS ONLINE."
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.reply || "Server error");
        }

        appendMessage("CONNECTION TEST: " + data.reply);
        setStatus("AI CONNECTION SUCCESSFUL");

      } catch (error) {
        setStatus("CONNECTION FAILED");
        appendMessage("TEST ERROR: " + error.message);
      }
    };
  }

  // SETTINGS

  function renderSettings() {
    workspaceTitle.textContent = "JARVIS SETTINGS";

    workspaceContent.innerHTML = `
      <h3>INTERFACE SETTINGS</h3>
      <button id="resetChat">CLEAR CHAT DISPLAY</button>
      <button id="closeSettings">CLOSE SETTINGS</button>
      <p>Memory and missions are saved locally
      in this browser.</p>
      <p>Camera access is controlled by your browser
      permissions.</p>
    `;

    $("resetChat").onclick = () => {
      showMessage("JARVIS: Chat display cleared.");
    };

    $("closeSettings").onclick = closeWorkspace;
  }

  // NAVIGATION

  function openPanel(name) {
    if (name === "home") {
      closeWorkspace();
      return;
    }

    workspace.classList.add("open");

    if (name === "vision") renderVision();
    if (name === "memory") renderMemory();
    if (name === "missions") renderMissions();
    if (name === "monitor") renderMonitor();
    if (name === "settings") renderSettings();

    document.querySelectorAll(".nav-button").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.panel === name
      );
    });

    workspace.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function closeWorkspace() {
    workspace.classList.remove("open");

    document.querySelectorAll(".nav-button").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.panel === "home"
      );
    });
  }

  $("closeWorkspace").onclick = closeWorkspace;

  document.querySelectorAll("[data-panel]").forEach(button => {
    button.addEventListener("click", () => {
      openPanel(button.dataset.panel);
    });
  });

  // QUICK COMMANDS

  document.querySelectorAll("[data-command]").forEach(button => {
    button.onclick = () => {
      message.value = button.dataset.command;
      sendMessage();
    };
  });

  // WORLD DATA

  document.querySelectorAll("[data-topic]").forEach(button => {
    button.onclick = () => {
      message.value =
        "Tell me about " + button.dataset.topic + ".";
      sendMessage();
    };
  });

  // EXPOSE FUNCTIONS

  window.sendMessage = sendMessage;
  window.listen = listen;
  window.startCamera = startCamera;
  window.stopCamera = stopCamera;

  $("memoryCount").textContent =
    memories.length + " SAVED NOTES";

  $("missionPreview").textContent =
    missions.length
      ? missions.length + " ACTIVE MISSIONS"
      : "NO ACTIVE MISSIONS";

  setStatus("SYSTEM ONLINE");
});
