import { getFirestore, doc, getDoc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

// ==================== DATEN ====================
const essenListe = [
    "Essen1", "Essen2", "Essen3", "Essen4", "Essen5", "Essen6", "Essen7",
    "Essen8", "Essen9", "Essen10", "Essen11", "Essen12", "Essen13",
    "Pasta Bolognese", "Pizza Margherita", "Gemüsecurry", "Chili sin Carne",
    "Sushi Bowl", "Burger & Pommes", "Lasagne", "Salat mit Tofu"
];

const raeume = ["Schlafzimmer", "Wohnzimmer mit Balkon", "Flur", "Bad", "Küche"];
const extraAufgaben = ["Wäsche gemacht?", "Spülmaschine?"];

let db;
let essensplanData = {};
let putzplanData = {};
let wochenendplanData = [];
let customFoodIdeas = [];
let currentWeek = getWeekNumber(new Date());

// ==================== FIREBASE INIT ====================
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

// ==================== SAVE BUTTON ANIMATION ====================
function animateSaveButton(button) {
    const originalText = button.textContent;
    button.innerHTML = '<span>Gespeichert!</span>';
    button.classList.add('saving');
    button.disabled = true;
    
    setTimeout(() => {
        button.classList.remove('saving');
        button.disabled = false;
        button.innerHTML = originalText;
    }, 3000);
}

// ==================== ZEIT & DATUM ====================
function updateDateTime() {
    const now = new Date();
    const timeString = now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateString = now.toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    
    document.getElementById('time').textContent = timeString;
    document.getElementById('date').textContent = dateString;
}

updateDateTime();
setInterval(updateDateTime, 1000);

// ==================== NAVIGATION ====================
const cards = document.querySelectorAll('.card');
const backBtn = document.getElementById('back-btn');
const overview = document.getElementById('overview');

cards.forEach(card => {
    card.addEventListener('click', () => {
        const section = card.dataset.section;
        overview.classList.remove('active');
        document.getElementById(`${section}-view`).classList.add('active');
        backBtn.classList.add('active');
    });
});

backBtn.addEventListener('click', () => {
    document.querySelectorAll('.section-view').forEach(view => {
        view.classList.remove('active');
    });
    overview.classList.add('active');
    backBtn.classList.remove('active');
});

// ==================== HELPER FUNCTIONS ====================
function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function getMondayOfWeek() {
    const today = new Date();
    const day = today.getDay();
    const diff = today.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(today.setDate(diff));
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

function get10RandomEssen() {
    const shuffled = [...essenListe].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 10);
}

// ==================== ESSENSPLAN ====================
async function loadEssensplanFromFirebase() {
    const docRef = doc(db, 'homeplaner', 'essensplan');
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.week === currentWeek) {
            essensplanData = data.planData || {};
            customFoodIdeas = data.customIdeas || [];
            return data.foodPool || get10RandomEssen();
        }
    }
    
    essensplanData = {};
    customFoodIdeas = [];
    const newFoodPool = get10RandomEssen();
    await setDoc(docRef, {
        week: currentWeek,
        planData: {},
        foodPool: newFoodPool,
        customIdeas: []
    });
    return newFoodPool;
}

async function initEssensplan() {
    const foodPool = document.getElementById('food-pool');
    foodPool.innerHTML = '';
    
    const randomEssen = await loadEssensplanFromFirebase();
    const usedEssen = Object.values(essensplanData).flat();
    
    const allAvailableFood = [...randomEssen, ...customFoodIdeas];
    const availableEssen = allAvailableFood.filter(essen => !usedEssen.includes(essen));
    
    availableEssen.forEach(essen => {
        const foodItem = document.createElement('div');
        foodItem.className = 'food-item';
        if (customFoodIdeas.includes(essen)) {
            foodItem.classList.add('custom');
        }
        foodItem.draggable = true;
        foodItem.textContent = essen;
        foodItem.addEventListener('dragstart', dragStart);
        foodItem.addEventListener('dragend', dragEnd);
        foodPool.appendChild(foodItem);
    });
    
    loadEssensplan();
}

function loadEssensplan() {
    const days = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
    days.forEach(day => {
        const dropZone = document.querySelector(`.day-box[data-day="${day}"] .drop-zone`);
        dropZone.innerHTML = '';
        
        if (essensplanData[day]) {
            essensplanData[day].forEach(essen => {
                const item = document.createElement('div');
                item.className = 'dropped-item';
                item.draggable = true;
                item.textContent = essen;
                item.addEventListener('dragstart', dragStart);
                item.addEventListener('dragend', dragEnd);
                dropZone.appendChild(item);
            });
        }
    });
}

let draggedElement = null;

function dragStart(e) {
    draggedElement = e.target;
    e.target.classList.add('dragging');
}

function dragEnd(e) {
    e.target.classList.remove('dragging');
}

document.querySelectorAll('.drop-zone').forEach(zone => {
    zone.addEventListener('dragover', e => {
        e.preventDefault();
        zone.classList.add('drag-over');
    });
    
    zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
    });
    
    zone.addEventListener('drop', e => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        
        if (draggedElement) {
            const day = zone.closest('.day-box').dataset.day;
            const essenText = draggedElement.textContent;
            
            if (draggedElement.classList.contains('food-item')) {
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
                draggedElement.remove();
            } else if (draggedElement.classList.contains('dropped-item')) {
                const oldDay = draggedElement.closest('.day-box').dataset.day;
                essensplanData[oldDay] = essensplanData[oldDay].filter(e => e !== essenText);
                
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
            }
            
            loadEssensplan();
        }
    });
});

document.getElementById('food-pool').addEventListener('dragover', e => {
    e.preventDefault();
});

document.getElementById('food-pool').addEventListener('drop', e => {
    e.preventDefault();
    
    if (draggedElement && draggedElement.classList.contains('dropped-item')) {
        const day = draggedElement.closest('.day-box').dataset.day;
        const essenText = draggedElement.textContent;
        essensplanData[day] = essensplanData[day].filter(e => e !== essenText);
        loadEssensplan();
        initEssensplan();
    }
});

document.getElementById('add-custom-food').addEventListener('click', async () => {
    const input = document.getElementById('custom-food-input');
    const customFood = input.value.trim();
    
    if (customFood && !customFoodIdeas.includes(customFood)) {
        customFoodIdeas.push(customFood);
        
        const docRef = doc(db, 'homeplaner', 'essensplan');
        const docSnap = await getDoc(docRef);
        const currentData = docSnap.exists() ? docSnap.data() : {};
        
        await setDoc(docRef, {
            ...currentData,
            customIdeas: customFoodIdeas
        });
        
        input.value = '';
        initEssensplan();
    }
});

document.getElementById('save-essensplan').addEventListener('click', async (e) => {
    const button = e.target;
    const docRef = doc(db, 'homeplaner', 'essensplan');
    const docSnap = await getDoc(docRef);
    const currentFoodPool = docSnap.exists() ? docSnap.data().foodPool : get10RandomEssen();
    
    await setDoc(docRef, {
        week: currentWeek,
        planData: essensplanData,
        foodPool: currentFoodPool,
        customIdeas: customFoodIdeas
    });
    
    animateSaveButton(button);
});

// ==================== PUTZPLAN ====================
function generatePutzplan() {
    const days = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
    const tasks = {};
    const shuffledRaeume = [...raeume].sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < 5; i++) {
        tasks[days[i]] = shuffledRaeume[i];
    }
    
    days.forEach(day 
