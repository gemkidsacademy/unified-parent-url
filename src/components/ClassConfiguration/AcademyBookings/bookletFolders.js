const FOLDERS_URL = "https://krishbackend-production-9603.up.railway.app/booklet-folders";

// The chatbot's booklet folders in Google Drive: [{program, year, terms}].
export async function loadBookletFolders() {
    const response = await fetch(FOLDERS_URL);
    if (!response.ok) throw new Error(`Booklet folders: ${response.status}`);
    return (await response.json()).folders;
}
