import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { installAuthToken, getAccessToken } from "./authToken";

// Send the login token with every backend request (see authToken.js).
installAuthToken();

// A login saved before tokens existed has no token, so its requests would be
// refused once the backend requires one. Ask those users to log in again.
if (!getAccessToken()) {
  try {
    localStorage.removeItem("parentData");
    localStorage.removeItem("interviewAdminData");
  } catch {
    /* storage unavailable */
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
