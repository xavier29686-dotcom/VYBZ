
const $ = id => document.getElementById(id);

let tracks = JSON.parse(localStorage.getItem("vybz_tracks") || "[]");
let liked = JSON.parse(localStorage.getItem("vybz_liked") || "[]");
let playlists = JSON.parse(localStorage.getItem("vybz_playlists") || "{}");

let currentIndex = -1;
let currentPlaylist = null;
let player = null;
let playerReady = false;
let pendingTrack = null;
let progressTimer = null;

function save() {
  localStorage.setItem("vybz_tracks", JSON.stringify(tracks));
  localStorage.setItem("vybz_liked", JSON.stringify(liked));
  localStorage.setItem("vybz_playlists", JSON.stringify(playlists));
}

function getVideoId(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      return parsed.pathname.split("/")[1];
    }

    if (host.endsWith("youtube.com")) {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v");
      }

      const match = parsed.pathname.match(
        /^\/(?:embed|shorts|live)\/([^/?]+)/
      );

      return match ? match[1] : null;
    }
  } catch (error) {
    return null;
  }

  return null;
}

function showPage(name) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  const page = $(name + "Page");

  if (page) page.classList.remove("hidden");

  document.querySelectorAll("nav a").forEach(link => {
    link.classList.toggle("active", link.dataset.page === name);
  });

  if (name === "home") renderHome();
  if (name === "library") renderLibrary();
  if (name === "liked") renderLiked();
  if (name === "search") searchMusic($("mainSearch").value);
}

document.querySelectorAll("nav a").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    showPage(link.dataset.page);
  });
});

function addSong() {
  const title = $("songTitle").value.trim();
  const artist = $("songArtist").value.trim();
  const url = $("songUrl").value.trim();
  const videoId = getVideoId(url);

  if (!title || !artist || !videoId) {
    $("addMessage").textContent =
      "Please enter a title, artist and valid YouTube URL.";
    return;
  }

  if (tracks.some(track => track.videoId === videoId)) {
    $("addMessage").textContent = "This song is already in your library.";
    return;
  }

  tracks.unshift({
    id: Date.now().toString(),
    title,
    artist,
    videoId
  });

  save();

  $("songTitle").value = "";
  $("songArtist").value = "";
  $("songUrl").value = "";
  $("addMessage").textContent = "Song added successfully! 🎵";

  renderHome();
  renderLibrary();
}

$("addSong").addEventListener("click", addSong);

function renderHome() {
  $("trackCount").textContent = tracks.length + " songs";

  $("homeTracks").innerHTML = tracks.length
    ? tracks.map((track, index) => `
      <div class="music-card" onclick="playTrack(${index})">
        <div class="art">♫</div>
        <strong>${escapeHTML(track.title)}</strong>
        <small>${escapeHTML(track.artist)}</small>
      </div>
    `).join("")
    : `<p class="muted">Your music collection is empty. Add a song below to get started!</p>`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function trackRow(track) {
  const index = tracks.findIndex(item => item.id === track.id);
  const isLiked = liked.includes(track.id);

  return `
    <div class="track-row">
      <div class="art" onclick="playTrack(${index})">♫</div>
      <div class="track-info" onclick="playTrack(${index})" style="cursor:pointer">
        <strong>${escapeHTML(track.title)}</strong>
        <small>${escapeHTML(track.artist)}</small>
      </div>
      <button onclick="toggleLike('${track.id}')" title="Like">
        ${isLiked ? "♥" : "♡"}
      </button>
      <button onclick="addToPlaylist('${track.id}')" title="Add to playlist">＋</button>
      <button onclick="playTrack(${index})" title="Play">▶</button>
    </div>
  `;
}

function renderLibrary() {
  $("libraryTracks").innerHTML = tracks.length
    ? tracks.map(trackRow).join("")
    : "<p class='muted'>Your library is empty. Add some music!</p>";
}

function renderLiked() {
  const likedTracks = tracks.filter(track => liked.includes(track.id));

  $("likedCount").textContent = likedTracks.length + " songs";

  $("likedTracks").innerHTML = likedTracks.length
    ? likedTracks.map(trackRow).join("")
    : "<p class='muted'>You haven't liked any songs yet.</p>";
}

function toggleLike(id) {
  if (liked.includes(id)) {
    liked = liked.filter(item => item !== id);
  } else {
    liked.push(id);
  }

  save();
  renderHome();
  renderLibrary();
  renderLiked();
}

function searchMusic(query) {
  const q = query.trim().toLowerCase();

  const results = tracks.filter(track =>
    track.title.toLowerCase().includes(q) ||
    track.artist.toLowerCase().includes(q)
  );

  $("searchResults").innerHTML = results.length
    ? results.map(trackRow).join("")
    : "<p class='muted'>No songs found in your VYBZ library. Try YouTube search!</p>";
}

$("mainSearch").addEventListener("input", event => {
  searchMusic(event.target.value);
});

$("searchInput").addEventListener("input", event => {
  $("mainSearch").value = event.target.value;
  showPage("search");
  $("mainSearch").focus();
  searchMusic(event.target.value);
});

$("youtubeSearch").addEventListener("click", () => {
  const query = $("mainSearch").value.trim();

  if (!query) {
    window.open("https://www.youtube.com/", "_blank");
    return;
  }

  window.open(
    "https://www.youtube.com/results?search_query=" +
    encodeURIComponent(query),
    "_blank"
  );
});

$("newPlaylist").addEventListener("click", () => {
  const name = prompt("What would you like to call your playlist?");

  if (!name || !name.trim()) return;

  const cleanName = name.trim();

  if (playlists[cleanName]) {
    alert("That playlist already exists!");
    return;
  }

  playlists[cleanName] = [];
  save();
  renderPlaylists();
});

function renderPlaylists() {
  $("playlistLinks").innerHTML = Object.keys(playlists).map(name => `
    <div class="playlist-link"
      onclick="openPlaylist('${escapeHTML(name).replace(/'/g, "\\'")}')">
      ♫ ${escapeHTML(name)}
    </div>
  `).join("");
}

function addToPlaylist(id) {
  const names = Object.keys(playlists);

  if (!names.length) {
    alert("Create a playlist first!");
    return;
  }

  const name = prompt("Enter playlist name:\n" + names.join("\n"));

  if (!name || !playlists[name]) {
    alert("Playlist not found.");
    return;
  }

  if (!playlists[name].includes(id)) {
    playlists[name].push(id);
    save();
    alert("Added to " + name + "!");
  } else {
    alert("That song is already in this playlist.");
  }
}

function openPlaylist(name) {
  if (!playlists[name]) return;

  currentPlaylist = name;

  $("playlistTitle").textContent = name;

  const items = playlists[name]
    .map(id => tracks.find(track => track.id === id))
    .filter(Boolean);

  $("playlistTracks").innerHTML = items.length
    ? items.map(trackRow).join("")
    : "<p class='muted'>This playlist is empty.</p>";

  document.querySelectorAll(".page").forEach(page =>
    page.classList.add("hidden")
  );

  $("playlistPage").classList.remove("hidden");

  document.querySelectorAll("nav a").forEach(link =>
    link.classList.remove("active")
  );
}

// YouTube IFrame Player API
const apiScript = document.createElement("script");
apiScript.src = "https://www.youtube.com/iframe_api";
document.head.appendChild(apiScript);

window.onYouTubeIframeAPIReady = function() {
  player = new YT.Player("youtubePlayer", {
    height: "1",
    width: "1",
    playerVars: {
      playsinline: 1,
      controls: 1,
      origin: window.location.origin
    },
    events: {
      onReady: () => {
        playerReady = true;

        player.setVolume(Number($("volume").value));

        if (pendingTrack !== null) {
          const index = pendingTrack;
          pendingTrack = null;
          playTrack(index);
        }
      },

      onStateChange: event => {
        if (event.data === YT.PlayerState.PLAYING) {
          $("playPause").textContent = "Ⅱ";
        }

        if (event.data === YT.PlayerState.PAUSED ||
            event.data === YT.PlayerState.ENDED) {
          $("playPause").textContent = "▶";
        }

        if (event.data === YT.PlayerState.ENDED) {
          nextTrack();
        }
      },

      onError: () => {
        $("currentTitle").textContent = "Video unavailable";
        $("currentArtist").textContent = "Try another music video";
        $("playPause").textContent = "▶";
      }
    }
  });
};

function playTrack(index) {
  if (!tracks[index]) return;

  if (!playerReady) {
    pendingTrack = index;
    $("currentTitle").textContent = tracks[index].title;
    $("currentArtist").textContent = "Loading player...";
    return;
  }

  currentIndex = index;

  const track = tracks[index];

  $("currentTitle").textContent = track.title;
  $("currentArtist").textContent = track.artist;
  $("playPause").textContent = "Ⅱ";

  $("likeCurrent").textContent =
    liked.includes(track.id) ? "♥" : "♡";

  player.loadVideoById(track.videoId);
  player.setVolume(Number($("volume").value));
}

function togglePlay() {
  if (!playerReady) {
    if (tracks.length) playTrack(0);
    return;
  }

  const state = player.getPlayerState();

  if (state === YT.PlayerState.PLAYING) {
    player.pauseVideo();
  } else if (currentIndex >= 0) {
    player.playVideo();
  } else if (tracks.length) {
    playTrack(0);
  }
}

function nextTrack() {
  if (!tracks.length) return;

  const next = currentIndex < 0
    ? 0
    : (currentIndex + 1) % tracks.length;

  playTrack(next);
}

function previousTrack() {
  if (!tracks.length) return;

  const previous = currentIndex <= 0
    ? tracks.length - 1
    : currentIndex - 1;

  playTrack(previous);
}

$("playPause").addEventListener("click", togglePlay);
$("next").addEventListener("click", nextTrack);
$("previous").addEventListener("click", previousTrack);

$("likeCurrent").addEventListener("click", () => {
  if (currentIndex < 0) return;

  toggleLike(tracks[currentIndex].id);

  $("likeCurrent").textContent =
    liked.includes(tracks[currentIndex].id) ? "♥" : "♡";
});

$("volume").addEventListener("input", event => {
  if (playerReady) {
    player.setVolume(Number(event.target.value));
  }
});

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);

  return mins + ":" + String(secs).padStart(2, "0");
}

$("progress").addEventListener("input", event => {
  if (!playerReady) return;

  const duration = player.getDuration();

  if (duration > 0) {
    player.seekTo(duration * Number(event.target.value) / 100, true);
  }
});

progressTimer = setInterval(() => {
  if (!playerReady) return;

  const state = player.getPlayerState();

  if (state !== YT.PlayerState.PLAYING) return;

  const current = player.getCurrentTime();
  const duration = player.getDuration();

  $("currentTime").textContent = formatTime(current);
  $("duration").textContent = formatTime(duration);

  $("progress").value = duration
    ? current / duration * 100
    : 0;
}, 1000);

// Start the website
renderHome();
renderLibrary();
renderLiked();
renderPlaylists();
showPage("home");
