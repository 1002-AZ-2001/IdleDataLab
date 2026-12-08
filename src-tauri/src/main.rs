// Application de bureau IdleDataLab : une fenêtre native qui affiche le jeu web.
// La partie est conservée dans le profil de l'application (IndexedDB de WebKitGTK).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod update;

fn main() {
    let mut builder = tauri::Builder::default()
        // Ouvre les liens (page des releases, code source) dans le navigateur du système.
        .plugin(tauri_plugin_opener::init());
    // Mise à jour sur demande : seulement si une clé publique de signature est embarquée.
    if let Some(key) = update::pubkey() {
        builder = builder.plugin(tauri_plugin_updater::Builder::new().pubkey(key).build());
    }
    builder
        .manage(update::PendingUpdate::default())
        .invoke_handler(tauri::generate_handler![
            update::update_support,
            update::install_update,
            update::restart_app
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement d'IdleDataLab");
}
