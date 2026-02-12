// ==================== DATEN ====================
const essenListe = [
    "Essen1", "Essen2", "Essen3", "Essen4", "Essen5", "Essen6", "Essen7",
    "Essen8", "Essen9", "Essen10", "Essen11", "Essen12", "Essen13",
    "Pasta Bolognese", "Pizza Margherita", "Gemüsecurry", "Chili sin Carne",
    "Sushi Bowl", "Burger & Pommes", "Lasagne", "Salat mit Tofu"
];

const raeume = ["Schlafzimmer", "Wohnzimmer mit Balkon", "Flur", "Bad", "Küche"];
const extraAufgaben = ["Wäsche gemacht?", "Spülmaschine?"];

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

// ==================== ESSENSPLAN ====================
let essensplanData = JSON.parse(localStorage.getItem('essensplanData')) || {};
let currentWeek = getWeekNumber(new Date());

function getWeekNumber(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function checkWeekReset() {
    const savedWeek = localStorage.getItem('currentWeek');
    if (!savedWeek || parseInt(savedWeek) !== currentWeek) {
        essensplanData = {};
        localStorage.setItem('essensplanData', JSON.stringify(essensplanData));
        localStorage.setItem('currentWeek', currentWeek);
        initEssensplan();
    }
}

function get10RandomEssen() {
    const shuffled = [...essenListe].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 10);
}

function initEssensplan() {
    checkWeekReset();
    const foodPool = document.getElementById('food-pool');
    foodPool.innerHTML = '';
    
    const savedPool = JSON.parse(localStorage.getItem('foodPool'));
    const randomEssen = savedPool || get10RandomEssen();
    
    if (!savedPool) {
        localStorage.setItem('foodPool', JSON.stringify(randomEssen));
    }
    
    const usedEssen = Object.values(essensplanData).flat();
    const availableEssen = randomEssen.filter(essen => !usedEssen.includes(essen));
    
    availableEssen.forEach(essen => {
        const foodItem = document.createElement('div');
        foodItem.className = 'food-item';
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

document.getElementById('save-essensplan').addEventListener('click', () => {
    localStorage.setItem('essensplanData', JSON.stringify(essensplanData));
    alert('Essensplan gespeichert!');
});

// ==================== PUTZPLAN ====================
let putzplanData = JSON.parse(localStorage.getItem('putzplanData')) || {};

function checkPutzplanReset() {
    const savedWeek = localStorage.getItem('putzplanWeek');
    if (!savedWeek || parseInt(savedWeek) !== currentWeek) {
        putzplanData = { tasks: generatePutzplan(), completed: {} };
        localStorage.setItem('putzplanData', JSON.stringify(putzplanData));
        localStorage.setItem('putzplanWeek', currentWeek);
    }
}

function generatePutzplan() {
    const days = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
    const tasks = {};
    const shuffledRaeume = [...raeume].sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < 5; i++) {
        tasks[days[i]] = shuffledRaeume[i];
    }
    
    days.forEach(day => {
        if (Math.random() > 0.5) {
            const extraTask = extraAufgaben[Math.floor(Math.random() * extraAufgaben.length)];
            tasks[day] = tasks[day] ? `${tasks[day]} + ${extraTask}` : extraTask;
        }
    });
    
    return tasks;
}

function initPutzplan() {
    checkPutzplanReset();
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
        
        if (putzplanData.completed[day.key]) {
            dayBox.classList.add('completed');
        } else if (dayDate < today && putzplanData.tasks[day.key]) {
            dayBox.classList.add('missed');
        }
        
        dayBox.addEventListener('click', () => {
            if (putzplanData.tasks[day.key]) {
                if (putzplanData.completed[day.key]) {
                    delete putzplanData.completed[day.key];
                    dayBox.classList.remove('completed');
                } else {
                    putzplanData.completed[day.key] = true;
                    dayBox.classList.add('completed');
                    dayBox.classList.remove('missed');
                }
            }
        });
        
        putzplanWeek.appendChild(dayBox);
    });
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

document.getElementById('save-putzplan').addEventListener('click', () => {
    localStorage.setItem('putzplanData', JSON.stringify(putzplanData));
    alert('Putzplan gespeichert!');
});

// ==================== WOCHENENDPLAN ====================
let wochenendplanData = JSON.parse(localStorage.getItem('wochenendplanData')) || [];

function initWochenendplan() {
    const tbody = document.getElementById('aktivitaeten-body');
    tbody.innerHTML = '';
    
    wochenendplanData.forEach((item, index) => {
        const tr = document.createElement('tr');
        
        const tdAktivitaet = document.createElement('td');
        tdAktivitaet.textContent = item.aktivitaet;
        tr.appendChild(tdAktivitaet);
        
        const tdWo = document.createElement('td');
        tdWo.textContent = item.wo;
        tr.appendChild(tdWo);
        
        const tdLink = document.createElement('td');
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
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'delete-btn';
        deleteBtn.textContent = 'Löschen';
        deleteBtn.addEventListener('click', () => {
            wochenendplanData.splice(index, 1);
            localStorage.setItem('wochenendplanData', JSON.stringify(wochenendplanData));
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
        localStorage.setItem('wochenendplanData', JSON.stringify(wochenendplanData));
        
        document.getElementById('aktivitaet-input').value = '';
        document.getElementById('wo-input').value = '';
        document.getElementById('link-input').value = '';
        
        initWochenendplan();
    } else {
        alert('Bitte fülle mindestens Aktivität und Wo aus!');
    }
});

document.getElementById('save-wochenendplan').addEventListener('click', () => {
    localStorage.setItem('wochenendplanData', JSON.stringify(wochenendplanData));
    alert('Wochenendplan gespeichert!');
});

// ==================== INIT ====================
initEssensplan();
initPutzplan();
initWochenendplan();
