// Application de bureau IdleDataLab : une fenêtre native qui affiche le jeu web.
// La partie est conservée dans le profil de l'application (IndexedDB de WebKitGTK).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("erreur au lancement d'IdleDataLab");
}
