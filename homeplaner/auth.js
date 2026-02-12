import { getFirestore, doc, getDoc } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

let db;

function waitForFirebase() {
    return new Promise((resolve) => {
        const checkFirebase = setInterval(() => {
            if (window.firebaseDB) {
                clearInterval(checkFirebase);
                db = window.firebaseDB;
                resolve();
            }
        }, 100);
    });
}

async function checkPassword() {
    // Prüfe ob bereits eingeloggt (Session)
    if (sessionStorage.getItem('homeplanerAuth') === 'true') {
        unlockApp();
        return;
    }

    // Zeige Passwort-Overlay
    document.getElementById('password-overlay').style.display = 'flex';
}

async function verifyPassword(inputPassword) {
    try {
        const docRef = doc(db, 'config', 'password');
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const correctPassword = docSnap.data().value;
            
            if (inputPassword === correctPassword) {
                sessionStorage.setItem('homeplanerAuth', 'true');
                unlockApp();
                return true;
            } else {
                showError('❌ Falsches Passwort!');
                return false;
            }
        } else {
            showError('⚠️ Passwort-Konfiguration nicht gefunden!');
            return false;
        }
    } catch (error) {
        showError('❌ Fehler: ' + error.message);
        return false;
    }
}

function unlockApp() {
    document.getElementById('password-overlay').style.display = 'none';
    document.getElementById('main-content').classList.remove('locked');
}

function showError(message) {
    const errorDiv = document.getElementById('password-error');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    
    setTimeout(() => {
        errorDiv.style.display = 'none';
    }, 3000);
}

// Event Listeners
document.getElementById('password-submit').addEventListener('click', async () => {
    const password = document.getElementById('password-input').value;
    if (password) {
        await verifyPassword(password);
    }
});

document.getElementById('password-input').addEventListener('keypress', async (e) => {
    if (e.key === 'Enter') {
        const password = document.getElementById('password-input').value;
        if (password) {
            await verifyPassword(password);
        }
    }
});

// Init
waitForFirebase().then(() => {
    checkPassword();
});
