
const STORAGE_KEY = "grand_activity_junior_admin";

let people = [];

try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) people = saved;
} catch (e) {
    people = [];
}

let currentTab = "curators";
let searchQuery = "";

const drawer = document.getElementById("drawer");
const overlay = document.getElementById("drawerOverlay");
const modal = document.getElementById("modal");
const addButton = document.getElementById("addButton");
const addForm = document.getElementById("addForm");
const listContainer = document.getElementById("listContainer");
const searchInput = document.getElementById("searchInput");
const toast = document.getElementById("toast");

function savePeople() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(people));
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[c]);
}

// Уведомления

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

// Боковое меню

function openDrawer() {
    drawer.classList.add("open");
    overlay.classList.add("open");
}

function closeDrawer() {
    drawer.classList.remove("open");
    overlay.classList.remove("open");
}

document.getElementById("menuButton")
    .addEventListener("click", openDrawer);

document.getElementById("drawerClose")
    .addEventListener("click", closeDrawer);

overlay.addEventListener("click", closeDrawer);

// Переключение разделов

const tabSettings = {
    curators: {
        title: "Кураторы младшей администрации",
        description: "Список действующих кураторов"
    },
    candidates: {
        title: "Кандидаты на пост куратора младшей администрации",
        description: "Список кандидатов на должность куратора"
    },
    lists: {
        title: "Списки",
        description: "Управление добавленными людьми"
    }
};

document.querySelectorAll(".menu-item").forEach(button => {
    button.addEventListener("click", () => {
        currentTab = button.dataset.tab;

        document.querySelectorAll(".menu-item").forEach(item => {
            item.classList.toggle(
                "active",
                item.dataset.tab === currentTab
            );
        });

        closeDrawer();

        searchQuery = "";
        searchInput.value = "";

        render();

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
});

// Статистика

function updateStats() {
    document.getElementById("totalCount").textContent =
        people.length;

    document.getElementById("curatorCount").textContent =
        people.filter(p => p.type === "curator").length;

    document.getElementById("candidateCount").textContent =
        people.filter(p => p.type === "candidate").length;
}

// Поиск

searchInput.addEventListener("input", event => {
    searchQuery = event.target.value.trim().toLowerCase();
    renderList();
});

// Отображение страницы

function render() {
    const settings = tabSettings[currentTab];

    document.getElementById("sectionTitle").textContent =
        settings.title;

    document.getElementById("sectionDescription").textContent =
        settings.description;

    addButton.classList.toggle("hidden", currentTab !== "lists");

    updateStats();
    renderList();
}

// Отображение списка

function renderList() {
    let filtered = people;

    if (currentTab === "curators") {
        filtered = people.filter(p => p.type === "curator");
    } else if (currentTab === "candidates") {
        filtered = people.filter(p => p.type === "candidate");
    }

    if (searchQuery) {
        filtered = filtered.filter(p =>
            p.nick.toLowerCase().includes(searchQuery)
        );
    }

    if (filtered.length === 0) {
        let title = "Ничего не найдено";
        let description = "Попробуйте изменить поиск.";

        if (!searchQuery) {
            if (currentTab === "curators") {
                title = "Пока нет кураторов";
                description = "Кураторы появятся здесь.";
            } else if (currentTab === "candidates") {
                title = "Пока нет кандидатов";
                description = "Кандидаты появятся здесь.";
            } else {
                title = "Список пуст";
                description = "Нажмите «Добавить», чтобы создать запись.";
            }
        }

        listContainer.innerHTML = `
            <div class="empty">
                <div class="empty-icon">📋</div>
                <h3>${title}</h3>
                <p>${description}</p>
            </div>
        `;
        return;
    }

    listContainer.innerHTML = filtered.map(person => {
        const curator = person.type === "curator";

        return `
            <div class="person-card">
                <div class="person-info">
                    <div class="avatar">
                        ${escapeHTML(person.nick.charAt(0).toUpperCase())}
                    </div>
                    <div>
                        <div class="person-name">
                            ${escapeHTML(person.nick)}
                        </div>
                        <span class="person-status ${curator ? "" : "candidate"}">
                            ${curator ? "КУРАТОР" : "КАНДИДАТ"}
                        </span>
                    </div>
                </div>

                ${currentTab === "lists" ? `
                    <button class="delete-btn"
                        data-delete="${escapeHTML(person.id)}">
                        Удалить
                    </button>
                ` : ""}
            </div>
        `;
    }).join("");

    document.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", () => {
            deletePerson(button.dataset.delete);
        });
    });
}

// Открытие окна добавления

function openModal() {
    addForm.reset();
    modal.classList.remove("hidden");
}

function closeModal() {
    modal.classList.add("hidden");
}

addButton.addEventListener("click", openModal);

document.getElementById("closeModal")
    .addEventListener("click", closeModal);

document.getElementById("cancelButton")
    .addEventListener("click", closeModal);

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

// Добавление человека

addForm.addEventListener("submit", event => {
    event.preventDefault();

    const nick = document.getElementById("nickname").value.trim();
    const type = document.getElementById("personType").value;

    if (!nick) {
        showToast("Введите ник!");
        return;
    }

    if (people.some(p => p.nick.toLowerCase() === nick.toLowerCase())) {
        showToast("Такой ник уже существует!");
        return;
    }

    const person = {
        id: Date.now().toString() +
            Math.random().toString(36).slice(2),
        nick: nick,
        type: type
    };

    people.push(person);

    try {
        savePeople();
    } catch (error) {
        people.pop();
        showToast("Ошибка сохранения!");
        return;
    }

    closeModal();
    render();

    showToast(type === "curator"
        ? "Куратор добавлен!"
        : "Кандидат добавлен!"
    );
});

// Удаление человека

function deletePerson(id) {
    const person = people.find(p => p.id === id);
    if (!person) return;

    if (!confirm(
        `Удалить ${person.nick} из всех разделов?`
    )) return;

    const oldPeople = [...people];

    people = people.filter(p => p.id !== id);

    try {
        savePeople();
    } catch (error) {
        people = oldPeople;
        showToast("Ошибка сохранения!");
        return;
    }

    render();
    showToast("Человек удалён!");
}

// Закрытие по Escape

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeDrawer();
        closeModal();
    }
});

// Запуск

render();
