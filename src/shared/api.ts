// The address of the live server on Render
const liveServer = "https://sushi-new.onrender.com";

// GitHub Pages only hosts files, it has no server or database.
// So when the site is opened on github.io, requests go to the server on Render.
// On localhost and on Render the server is on the same address, so the path stays as it is.
export function apiUrl(path: string) {
  if (window.location.hostname.endsWith("github.io")) {
    return liveServer + path;
  }
  return path;
}
