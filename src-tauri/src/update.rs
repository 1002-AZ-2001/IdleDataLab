//! Mise à jour sur demande de l'application de bureau.
//!
//! Le joueur clique sur « Installer la mise à jour » : le manifeste `latest.json` de la dernière
//! release GitHub donne l'adresse du paquet et sa signature minisign. Le paquet est téléchargé,
//! sa signature vérifiée avec la clé publique embarquée (`updater-key.pub`), puis installé :
//!
//! - AppImage : le fichier est remplacé sur place (plugin updater de Tauri) ;
//! - .deb : `pkexec dpkg -i` (plugin updater de Tauri) ;
//! - Arch : `pkexec pacman -U` (ci-dessous), le paquet Arch reprenant le binaire du .deb.
//!
//! Sans clé publique embarquée, la fonction est désactivée et le jeu propose le téléchargement manuel.

use serde::Serialize;
use std::path::Path;
use std::process::Command;
use tauri::ipc::Channel;
use tauri::utils::config::BundleType;
use tauri::utils::platform::bundle_type;
use tauri::{AppHandle, Runtime};
use tauri_plugin_updater::UpdaterExt;

/// Clé publique minisign (contenu du fichier .pub généré par `tauri signer generate`).
const PUBKEY: &str = include_str!("../updater-key.pub");
/// Manifeste publié avec chaque release par le workflow `release.yml`.
const ENDPOINT: &str = "https://github.com/1002-AZ-2001/IdleDataLab/releases/latest/download/latest.json";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Appimage,
    Deb,
    Arch,
}

impl Kind {
    /// Clé du paquet dans `platforms` de latest.json.
    fn target(self) -> &'static str {
        match self {
            Kind::Appimage => "linux-x86_64-appimage",
            Kind::Deb => "linux-x86_64-deb",
            Kind::Arch => "linux-x86_64-arch",
        }
    }
}

pub fn pubkey() -> Option<&'static str> {
    let key = PUBKEY.trim();
    (!key.is_empty()).then_some(key)
}

/// Type d'installation en cours. `None` pour un binaire lancé hors paquet (développement).
fn detect() -> Option<Kind> {
    if !cfg!(all(target_os = "linux", target_arch = "x86_64")) {
        return None;
    }
    if std::env::var_os("APPIMAGE").is_some() {
        return Some(Kind::Appimage);
    }
    match bundle_type() {
        Some(BundleType::AppImage) => Some(Kind::Appimage),
        // Le paquet Arch reprend le binaire du .deb : pacman dit à quel paquet appartient l'exécutable.
        Some(BundleType::Deb) | Some(BundleType::Pacman) => {
            if owned_by_pacman() {
                Some(Kind::Arch)
            } else {
                Some(Kind::Deb)
            }
        }
        _ => None,
    }
}

fn owned_by_pacman() -> bool {
    let Ok(exe) = std::env::current_exe() else {
        return false;
    };
    Command::new("pacman")
        .arg("-Qqo")
        .arg(&exe)
        .output()
        .map(|o| o.status.success() && String::from_utf8_lossy(&o.stdout).trim() == "idledatalab")
        .unwrap_or(false)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Support {
    /// Type d'installation détecté, ou `null`.
    kind: Option<Kind>,
    /// Vrai si l'installation en un clic est possible (type connu et clé publique embarquée).
    available: bool,
}

#[tauri::command]
pub fn update_support() -> Support {
    let kind = detect();
    Support {
        kind,
        available: kind.is_some() && pubkey().is_some(),
    }
}

#[derive(Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
pub enum Progress {
    #[serde(rename_all = "camelCase")]
    Download { downloaded: u64, total: Option<u64> },
    Verified,
    Installing,
}

/// Télécharge, vérifie et installe la dernière version. Renvoie la version installée.
/// Le redémarrage est demandé ensuite par l'interface (`restart_app`), après la sauvegarde.
#[tauri::command]
pub async fn install_update<R: Runtime>(app: AppHandle<R>, on_progress: Channel<Progress>) -> Result<String, String> {
    let kind = detect().ok_or("Installation non reconnue : télécharge la nouvelle version depuis GitHub.")?;
    let key = pubkey().ok_or("Cette version ne sait pas vérifier les mises à jour : télécharge la nouvelle version depuis GitHub.")?;
    let endpoint = ENDPOINT.parse().map_err(|_| "Adresse de mise à jour invalide.")?;
    let updater = app
        .updater_builder()
        .pubkey(key)
        .target(kind.target())
        .endpoints(vec![endpoint])
        .and_then(|b| b.build())
        .map_err(|e| format!("Mise à jour impossible : {e}"))?;
    let update = updater
        .check()
        .await
        .map_err(|e| format!("Impossible de lire la dernière version : {e}"))?
        .ok_or("Tu as déjà la dernière version.")?;
    let version = update.version.clone();

    let mut downloaded: u64 = 0;
    let mut last_sent: u64 = 0;
    let bytes = update
        .download(
            |chunk, total| {
                downloaded += chunk as u64;
                // Au plus un message par 256 Kio pour ne pas inonder l'interface.
                if downloaded - last_sent >= 256 * 1024 || Some(downloaded) == total {
                    last_sent = downloaded;
                    let _ = on_progress.send(Progress::Download { downloaded, total });
                }
            },
            || {},
        )
        .await
        .map_err(|e| format!("Téléchargement ou signature refusés : {e}"))?;
    // `download` a vérifié la signature minisign avant de rendre les octets.
    let _ = on_progress.send(Progress::Verified);
    let _ = on_progress.send(Progress::Installing);

    tauri::async_runtime::spawn_blocking(move || match kind {
        Kind::Arch => install_pacman(&bytes),
        Kind::Appimage | Kind::Deb => update.install(&bytes).map_err(|e| format!("Installation échouée : {e}")),
    })
    .await
    .map_err(|e| format!("Installation interrompue : {e}"))??;
    Ok(version)
}

/// Les paquets Arch sont des archives zstd.
fn is_zstd(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0x28, 0xB5, 0x2F, 0xFD])
}

fn install_pacman(bytes: &[u8]) -> Result<(), String> {
    if !is_zstd(bytes) {
        return Err("Le fichier reçu n'est pas un paquet Arch.".into());
    }
    let dir = tempfile::Builder::new()
        .prefix("idledatalab-update")
        .tempdir()
        .map_err(|e| format!("Dossier temporaire indisponible : {e}"))?;
    let pkg = dir.path().join("idledatalab.pkg.tar.zst");
    std::fs::write(&pkg, bytes).map_err(|e| format!("Écriture du paquet impossible : {e}"))?;
    run_pkexec_pacman(&pkg)
}

fn run_pkexec_pacman(pkg: &Path) -> Result<(), String> {
    let status = Command::new("pkexec")
        .args(["pacman", "-U", "--noconfirm"])
        .arg(pkg)
        .status()
        .map_err(|_| "pkexec est introuvable : installe polkit ou mets à jour avec pacman -U.".to_string())?;
    match status.code() {
        Some(0) => Ok(()),
        // 126 : fenêtre d'authentification fermée ou mot de passe refusé.
        Some(126) | Some(127) => Err("Installation annulée : le mot de passe administrateur est nécessaire.".into()),
        _ => Err("pacman a refusé le paquet. Réessaie, ou installe-le avec pacman -U.".into()),
    }
}

/// Redémarre sur la nouvelle version (appelé par l'interface une fois la partie sauvegardée).
#[tauri::command]
pub fn restart_app<R: Runtime>(app: AppHandle<R>) {
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cibles_du_manifeste() {
        assert_eq!(Kind::Appimage.target(), "linux-x86_64-appimage");
        assert_eq!(Kind::Deb.target(), "linux-x86_64-deb");
        assert_eq!(Kind::Arch.target(), "linux-x86_64-arch");
    }

    #[test]
    fn reconnait_un_paquet_zstd() {
        assert!(is_zstd(&[0x28, 0xB5, 0x2F, 0xFD, 0x00]));
        assert!(!is_zstd(b"!<arch>\ndebian-binary"));
        assert!(install_pacman(b"pas un paquet").is_err());
    }

    #[test]
    fn sans_cle_la_fonction_est_desactivee() {
        // Hors paquet (tests), aucun type d'installation n'est détecté.
        assert!(!update_support().available);
    }
}
