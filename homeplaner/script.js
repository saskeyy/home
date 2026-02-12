import { getFirestore, doc, getDoc, setDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

// ==================== DATEN ====================
const essenListe = [
    "Essen1", "Essen2", "Essen3", "Essen4", "Essen5", "Essen6", "Essen7",
    "Essen8", "Essen9", "Essen10", "Essen11", "Essen12", "Essen13",
    "Pasta Bolognese", "Pizza Margherita", "Gemüsecurry", "Chili sin Carne",
    "Sushi Bowl", "Burger & Pommes", "Lasagne", "Salat mit Tofu"
];

const extraAufgaben = ["Wäsche gemacht?", "Spülmaschine?"];

let db;
let essensplanData = {};
let putzplanData = {};
let wochenendplanData = [];
let customFoodIdeas = [];
let currentWeek = getWeekNumber(new Date());
let isUpdatingEssensplan = false;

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

// Zurück-Funktion
function goBackToOverview() {
    document.querySelectorAll('.section-view').forEach(view => {
        view.classList.remove('active');
    });
    overview.classList.add('active');
    backBtn.classList.remove('active');
}

cards.forEach(card => {
    card.addEventListener('click', (e) => {
        e.stopPropagation();
        const section = card.dataset.section;
        overview.classList.remove('active');
        document.getElementById(`${section}-view`).classList.add('active');
        backBtn.classList.add('active');
    });
});

backBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    goBackToOverview();
});

// Homeplaner-Überschrift klickbar
document.querySelector('header h1').addEventListener('click', (e) => {
    e.stopPropagation();
    goBackToOverview();
});

// Klick außerhalb der Section-View
document.addEventListener('click', (e) => {
    const sectionViews = document.querySelectorAll('.section-view.active');
    if (sectionViews.length > 0) {
        const activeView = sectionViews[0];
        const backButton = document.getElementById('back-btn');
        
        // Prüfe ob Klick außerhalb der aktiven View und nicht auf Back-Button
        if (!activeView.contains(e.target) && e.target !== backButton) {
            goBackToOverview();
        }
    }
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

// ==================== TOUCH SUPPORT FÜR MOBILE ====================
let selectedFoodItem = null;

function setupTouchSupport() {
    // Touch für Food Items im Pool
    document.addEventListener('click', (e) => {
        const foodItem = e.target.closest('.food-item');
        const droppedItem = e.target.closest('.dropped-item');
        const dayBox = e.target.closest('.day-box');
        const foodPool = e.target.closest('.food-pool');
        
        // Wenn Food-Item angeklickt
        if (foodItem && !selectedFoodItem) {
            selectedFoodItem = foodItem;
            foodItem.style.transform = 'scale(1.1)';
            foodItem.style.boxShadow = '0 0 20px rgba(107, 163, 216, 0.8)';
            
            // Highlight alle day-boxes
            document.querySelectorAll('.day-box').forEach(box => {
                box.style.background = '#e3f2fd';
                box.style.border = '3px dashed #6ba3d8';
            });
            
            return;
        }
        
        // Wenn Dropped-Item angeklickt
        if (droppedItem && !selectedFoodItem) {
            selectedFoodItem = droppedItem;
            droppedItem.style.transform = 'scale(1.1)';
            droppedItem.style.boxShadow = '0 0 20px rgba(107, 163, 216, 0.8)';
            
            // Highlight Food Pool und day-boxes
            const pool = document.getElementById('food-pool');
            pool.style.background = '#e3f2fd';
            pool.style.border = '3px dashed #6ba3d8';
            
            document.querySelectorAll('.day-box').forEach(box => {
                box.style.background = '#e3f2fd';
                box.style.border = '3px dashed #6ba3d8';
            });
            
            return;
        }
        
        // Wenn Day-Box angeklickt und Item ausgewählt
        if (dayBox && selectedFoodItem) {
            e.stopPropagation();
            const day = dayBox.dataset.day;
            const essenText = selectedFoodItem.textContent;
            
            isUpdatingEssensplan = true;
            
            if (selectedFoodItem.classList.contains('food-item')) {
                // Aus Pool in Tag
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
                selectedFoodItem.remove();
            } else if (selectedFoodItem.classList.contains('dropped-item')) {
                // Von Tag zu anderem Tag
                const oldDayBox = selectedFoodItem.closest('.day-box');
                if (oldDayBox) {
                    const oldDay = oldDayBox.dataset.day;
                    essensplanData[oldDay] = essensplanData[oldDay].filter(e => e !== essenText);
                }
                
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
            }
            
            loadEssensplan();
            resetTouchSelection();
            isUpdatingEssensplan = false;
            return;
        }
        
        // Wenn Food-Pool angeklickt und Dropped-Item ausgewählt
        if (foodPool && selectedFoodItem && selectedFoodItem.classList.contains('dropped-item')) {
            e.stopPropagation();
            
            isUpdatingEssensplan = true;
            const dayBox = selectedFoodItem.closest('.day-box');
            if (dayBox) {
                const day = dayBox.dataset.day;
                const essenText = selectedFoodItem.textContent;
                
                // Entferne aus essensplanData
                if (essensplanData[day]) {
                    essensplanData[day] = essensplanData[day].filter(e => e !== essenText);
                }
                
                // Füge zurück zum Pool
                const foodItem = document.createElement('div');
                foodItem.className = 'food-item';
                if (customFoodIdeas.includes(essenText)) {
                    foodItem.classList.add('custom');
                }
                foodItem.draggable = true;
                foodItem.textContent = essenText;
                foodItem.addEventListener('dragstart', dragStart);
                foodItem.addEventListener('dragend', dragEnd);
                foodPool.appendChild(foodItem);
                
                loadEssensplan();
            }
            
            resetTouchSelection();
            isUpdatingEssensplan = false;
            return;
        }
        
        // Wenn woanders geklickt -> Auswahl zurücksetzen
        if (selectedFoodItem) {
            resetTouchSelection();
        }
    });
}

function resetTouchSelection() {
    if (selectedFoodItem) {
        selectedFoodItem.style.transform = '';
        selectedFoodItem.style.boxShadow = '';
        selectedFoodItem = null;
    }
    
    // Entferne alle Highlights
    document.querySelectorAll('.day-box').forEach(box => {
        box.style.background = '';
        box.style.border = '';
    });
    
    const pool = document.getElementById('food-pool');
    pool.style.background = '';
    pool.style.border = '';
}

document.querySelectorAll('.drop-zone').forEach(zone => {
    zone.addEventListener('dragover', e => {
        e.preventDefault();
        zone.classList.add('drag-over');
    });
    
    zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
    });
    
    zone.addEventListener('drop', async (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        
        if (draggedElement) {
            isUpdatingEssensplan = true;
            const day = zone.closest('.day-box').dataset.day;
            const essenText = draggedElement.textContent;
            
            if (draggedElement.classList.contains('food-item')) {
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
            } else if (draggedElement.classList.contains('dropped-item')) {
                const oldDayBox = draggedElement.closest('.day-box');
                if (oldDayBox) {
                    const oldDay = oldDayBox.dataset.day;
                    essensplanData[oldDay] = essensplanData[oldDay].filter(e => e !== essenText);
                }
                
                if (!essensplanData[day]) {
                    essensplanData[day] = [];
                }
                essensplanData[day].push(essenText);
            }
            
            loadEssensplan();
            
            // Sofort im Food Pool aktualisieren
            const foodPool = document.getElementById('food-pool');
            const usedEssen = Object.values(essensplanData).flat();
            
            // Entferne das Item aus dem Pool, wenn es jetzt benutzt wird
            if (draggedElement.classList.contains('food-item')) {
                draggedElement.remove();
            }
            
            isUpdatingEssensplan = false;
        }
    });
});

document.getElementById('food-pool').addEventListener('dragover', e => {
    e.preventDefault();
    const foodPool = document.getElementById('food-pool');
    foodPool.style.background = '#e3f2fd';
});

document.getElementById('food-pool').addEventListener('dragleave', e => {
    const foodPool = document.getElementById('food-pool');
    foodPool.style.background = '#f8f9fa';
});

document.getElementById('food-pool').addEventListener('drop', async (e) => {
    e.preventDefault();
    const foodPool = document.getElementById('food-pool');
    foodPool.style.background = '#f8f9fa';
    
    if (draggedElement && draggedElement.classList.contains('dropped-item')) {
        isUpdatingEssensplan = true;
        const dayBox = draggedElement.closest('.day-box');
        if (dayBox) {
            const day = dayBox.dataset.day;
            const essenText = draggedElement.textContent;
            
            // Entferne aus essensplanData
            if (essensplanData[day]) {
                essensplanData[day] = essensplanData[day].filter(e => e !== essenText);
            }
            
            // Füge zurück zum Pool hinzu
            const foodItem = document.createElement('div');
            foodItem.className = 'food-item';
            if (customFoodIdeas.includes(essenText)) {
                foodItem.classList.add('custom');
            }
            foodItem.draggable = true;
            foodItem.textContent = essenText;
            foodItem.addEventListener('dragstart', dragStart);
            foodItem.addEventListener('dragend', dragEnd);
            foodPool.appendChild(foodItem);
            
            // Entferne das dropped item
            draggedElement.remove();
            
            // Lade die Tage neu
            loadEssensplan();
        }
        isUpdatingEssensplan = false;
    }
});

document.getElementById('add-custom-food').addEventListener('click', async () => {
    const input = document.getElementById('custom-food-input');
    const customFood = input.value.trim();
    
    if (customFood && !customFoodIdeas.includes(customFood)) {
        isUpdatingEssensplan = true;
        customFoodIdeas.push(customFood);
        
        const docRef = doc(db, 'homeplaner', 'essensplan');
        const docSnap = await getDoc(docRef);
        const currentData = docSnap.exists() ? docSnap.data() : {};
        
        await setDoc(docRef, {
            ...currentData,
            customIdeas: customFoodIdeas
        });
        
        input.value = '';
        
        // Füge nur das neue Item zum Pool hinzu
        const foodPool = document.getElementById('food-pool');
        const foodItem = document.createElement('div');
        foodItem.className = 'food-item custom';
        foodItem.draggable = true;
        foodItem.textContent = customFood;
        foodItem.addEventListener('dragstart', dragStart);
        foodItem.addEventListener('dragend', dragEnd);
        foodPool.appendChild(foodItem);
        
        isUpdatingEssensplan = false;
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
    const tasks = {
        'mo': 'Schlafzimmer + Flur',
        'di': '',
        'mi': '',
        'do': 'Wohnzimmer',
        'fr': 'Küche',
        'sa': '',
        'so': 'Bad'
    };
    
    // Zufällig Extra-Aufgaben verteilen
    const availableDays = ['mo', 'di', 'mi', 'do', 'fr', 'sa']; // Sonntag ausgeschlossen (Bad + keine Wäsche)
    
    // Anzahl der Extra-Aufgaben die verteilt werden (zwischen 2-4)
    const numExtraTasks = Math.floor(Math.random() * 3) + 2;
    
    // Mische verfügbare Tage
    const shuffledDays = [...availableDays].sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < numExtraTasks && i < shuffledDays.length; i++) {
        const day = shuffledDays[i];
        const extraTask = extraAufgaben[Math.floor(Math.random() * extraAufgaben.length)];
        
        // Regel: Wäsche nicht am Sonntag (wegen Bad)
        if (extraTask === 'Wäsche gemacht?' && day === 'so') {
            continue;
        }
        
        if (tasks[day]) {
            tasks[day] = `${tasks[day]} + ${extraTask}`;
        } else {
            tasks[day] = extraTask;
        }
    }
    
    return tasks;
}

async function loadPutzplanFromFirebase() {
    const docRef = doc(db, 'homeplaner', 'putzplan');
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.week === currentWeek) {
            putzplanData = data;
            return;
        }
    }
    
    putzplanData = {
        week: currentWeek,
        tasks: generatePutzplan(),
        completed: {}
    };
    
    await setDoc(docRef, putzplanData);
}

async function initPutzplan() {
    await loadPutzplanFromFirebase();
    
    const putzplanWeek = document.getElementById('putzplan-week');
    putzplanWeek.innerHTML = '';
    
    const days = [
        { key: 'mo', name: 'Mo', date: getMondayOfWeek() },
        { key: 'di', name: 'Di', date: addDays(getMondayOfWeek(), 1) },
        { key: 'mi', name: 'Mi', date: addDays(getMondayOfWeek(), 2) },
        { key: 'do', name: 'Do', date: addDays(getMondayOfWeek(), 3) },
        { key: 'fr', name: 'Fr', date: addDays(getMondayOfWeek(), 4) },
        { key: 'sa', name: 'Sa', date: addDays(getMondayOfWeek(), 5) },
        { key: 'so', name: 'So', date: addDays(getMondayOfWeek(), 6) }
    ];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    days.forEach(day => {
        const dayBox = document.createElement('div');
        dayBox.className = 'day-box';
        dayBox.dataset.day = day.key;
        
        const h3 = document.createElement('h3');
        h3.textContent = day.name;
        dayBox.appendChild(h3);
        
        if (putzplanData.tasks[day.key]) {
            const task = document.createElement('div');
            task.className = 'task';
            task.textContent = putzplanData.tasks[day.key];
            dayBox.appendChild(task);
        }
        
        const dayDate = new Date(day.date);
        dayDate.setHours(0, 0, 0, 0);
        
        // Prüfe ob Tag in der Vergangenheit liegt
        const isPastDay = dayDate < today;
        
        if (putzplanData.completed[day.key]) {
            dayBox.classList.add('completed');
        } else if (isPastDay && putzplanData.tasks[day.key]) {
            dayBox.classList.add('missed');
        }
        
        // Nur klickbar wenn NICHT in der Vergangenheit
        if (!isPastDay && putzplanData.tasks[day.key]) {
            dayBox.style.cursor = 'pointer';
            dayBox.addEventListener('click', () => {
                if (putzplanData.completed[day.key]) {
                    delete putzplanData.completed[day.key];
                    dayBox.classList.remove('completed');
                } else {
                    putzplanData.completed[day.key] = true;
                    dayBox.classList.add('completed');
                }
            });
        } else if (isPastDay) {
            // Vergangene Tage: nicht klickbar
            dayBox.style.cursor = 'not-allowed';
            dayBox.style.opacity = '0.7';
        }
        
        putzplanWeek.appendChild(dayBox);
    });
}

document.getElementById('save-putzplan').addEventListener('click', async (e) => {
    const button = e.target;
    await setDoc(doc(db, 'homeplaner', 'putzplan'), putzplanData);
    animateSaveButton(button);
});

// ==================== WOCHENENDPLAN ====================
async function loadWochenendplanFromFirebase() {
    const docRef = doc(db, 'homeplaner', 'wochenendplan');
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
        wochenendplanData = docSnap.data().activities || [];
    } else {
        wochenendplanData = [];
    }
}

function initWochenendplan() {
    const tbody = document.getElementById('aktivitaeten-body');
    tbody.innerHTML = '';
    
    wochenendplanData.forEach((item, index) => {
        const tr = document.createElement('tr');
        
        const tdAktivitaet = document.createElement('td');
        tdAktivitaet.setAttribute('data-label', 'Aktivität:');
        tdAktivitaet.textContent = item.aktivitaet;
        tr.appendChild(tdAktivitaet);
        
        const tdWo = document.createElement('td');
        tdWo.setAttribute('data-label', 'Wo:');
        tdWo.textContent = item.wo;
        tr.appendChild(tdWo);
        
        const tdLink = document.createElement('td');
        tdLink.setAttribute('data-label', 'Link:');
        if (item.link) {
            const a = document.createElement('a');
            a.href = item.link;
            a.target = '_blank';
            a.textContent = 'Link öffnen';
            tdLink.appendChild(a);
        } else {
            tdLink.textContent = '-';
        }
        tr.appendChild(tdLink);
        
        const tdAktion = document.createElement('td');
        tdAktion.setAttribute('data-label', 'Aktion:');
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.textContent = 'Löschen';
        deleteBtn.addEventListener('click', async () => {
            wochenendplanData.splice(index, 1);
            await setDoc(doc(db, 'homeplaner', 'wochenendplan'), { activities: wochenendplanData });
            initWochenendplan();
        });
        tdAktion.appendChild(deleteBtn);
        tr.appendChild(tdAktion);
        
        tbody.appendChild(tr);
    });
}

document.getElementById('add-aktivitaet').addEventListener('click', () => {
    const aktivitaet = document.getElementById('aktivitaet-input').value.trim();
    const wo = document.getElementById('wo-input').value.trim();
    const link = document.getElementById('link-input').value.trim();
    
    if (aktivitaet && wo) {
        wochenendplanData.push({ aktivitaet, wo, link });
        
        document.getElementById('aktivitaet-input').value = '';
        document.getElementById('wo-input').value = '';
        document.getElementById('link-input').value = '';
        
        initWochenendplan();
    }
});

document.getElementById('save-wochenendplan').addEventListener('click', async (e) => {
    const button = e.target;
    await setDoc(doc(db, 'homeplaner', 'wochenendplan'), { activities: wochenendplanData });
    animateSaveButton(button);
});

// ==================== ECHTZEIT UPDATES ====================
function setupRealtimeListeners() {
    onSnapshot(doc(db, 'homeplaner', 'essensplan'), (doc) => {
        if (doc.exists() && !isUpdatingEssensplan) {
            const data = doc.data();
            if (data.week === currentWeek) {
                essensplanData = data.planData || {};
                customFoodIdeas = data.customIdeas || [];
                initEssensplan();
            }
        }
    });
    
    onSnapshot(doc(db, 'homeplaner', 'putzplan'), (doc) => {
        if (doc.exists()) {
            const data = doc.data();
            if (data.week === currentWeek) {
                putzplanData = data;
                initPutzplan();
            }
        }
    });
    
    onSnapshot(doc(db, 'homeplaner', 'wochenendplan'), (doc) => {
        if (doc.exists()) {
            wochenendplanData = doc.data().activities || [];
            initWochenendplan();
        }
    });
}

// ==================== INIT ====================
waitForFirebase().then(async () => {
    await initEssensplan();
    await initPutzplan();
    await loadWochenendplanFromFirebase();
    initWochenendplan();
    setupRealtimeListeners();
    setupTouchSupport();
});
