

let libraryGoogleToken = null;
let libraryGoogleEmail = "";
let googleInitAttempts = 0;

const GOOGLE_CLIENT_ID =
  "649147600537-nro1te7iqb2bh8jee0p03n6ag0hn41ht.apps.googleusercontent.com";

function libraryMessage(message) {
  const box = document.getElementById("libraryAdminMessage");
  if (box) box.textContent = message;
}

function libraryLoginStatus(message) {
  const box = document.getElementById("libraryLoginStatus");
  if (box) {
    box.style.display = "block";
    box.textContent = message;
  }
}

async function handleGoogleLogin(response) {
  libraryLoginStatus("Google Login तपासत आहे...");

  try {
    
