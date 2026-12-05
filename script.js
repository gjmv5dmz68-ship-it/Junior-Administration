
"use strict";

// ==========================================
// SUPABASE
// ==========================================

const SUPABASE_URL = "https://bvnigxwdgabreecogkzz.supabase.co";
const SUPABASE_KEY = "sb_publishable_2Mpi_vJOPqgRAXlGMUmxXg_aYnl43Ww";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ==========================================
// СОСТОЯНИЕ
// ==========================================

let people = [];
let currentTab = "curators";
let searchQuery = "";
let currentUser = null;
let authMode = "login";
let peopleChannel = null;
let toastTimer = null;
let sessionLoading = false;

// ==========================================
// КАТЕГОРИИ
// ==========================================

const PERSON_TYPES = {
    curator: {
        label: "КУРАТОРЫ МЛАДШЕЙ АДМИНИСТРАЦИИ",
        emptyTitle: "Пока нет кураторов",
        emptyDescription: "Добавленные кураторы появятся здесь.",
        success: "Куратор успешно добавлен!"
    },

    candidate: {
        label: "КАНДИДАТЫ НА ПОСТ КУРАТОРА",
        emptyTitle: "Пока нет кандидатов",
        emptyDescription: "Кандидаты на пост куратора появятся здесь.",
        success: "Кандидат успешно добавлен!"
    },

    juniorCandidate: {
        label: "КАНДИДАТЫ НА ПОСТ МЛАДШЕГО АДМИНИСТРАТОРА",
        emptyTitle: "Пока нет кандидатов",
        emptyDescription: "Кандидаты на пост младшего администратора появятся здесь.",
        success: "Кандидат успешно добавлен!"
    }
};

const TAB_SETTINGS = {
    curators: {
        title: "Кураторы младшей администрации",
        description: "Список действующих кураторов",
        type: "curator"
    },

    candidates: {
        title: "Кандидаты на пост куратора младшей администрации",
        description: "Список кандидатов на должность куратора",
        type: "candidate"
    },

    juniorCandidates: {
        title: "Кандидаты на пост младшего администратора",
        description: "Список кандидатов на должность младшего администратора",
        type: "juniorCandidate"
    },

    lists: {
        title: "Списки",
        description: "Управление всеми добавленными никами",
        type: null
    }
};

// ==========================================
// ЭЛЕМЕНТЫ
// ==========================================

const authScreen = document.getElementById("authScreen");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authTitle = document.getElementById("authTitle");
const authDescription = document.getElementById("authDescription");
const authSubmit = document.getElementById("authSubmit");
const authSwitch = document.getElementById("authSwitch");
const authMessage = document.getElementById("authMessage");

const app = document.getElementById("app");

const drawer = document.getElementById("drawer");
const drawerOverlay = document.getElementById("drawerOverlay");
const modal = document.getElementById("modal");

const menuButton = document.getElementById("menuButton");
const drawerClose = document.getElementById("drawerClose");

const addButton = document.getElementById("addButton");
const addForm = document.getElementById("addForm");
const nicknameInput = document.getElementById("nickname");
const personTypeSelect = document.getElementById("personType");
const submitAdd = document.getElementById("submitAdd");

const listContainer = document.getElementById("listContainer");
const searchInput = document.getElementById("searchInput");

const toast = document.getElementById("toast");

const sectionTitle = document.getElementById("sectionTitle");
const sectionDescription = document.getElementById("sectionDescription");

const logoutButton = document.getElementById("logoutButton");
const userRoleElement = document.getElementById("userRole");

// ==========================================
// УВЕДОМЛЕНИЯ
// ==========================================

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2500);
}

function showAuthMessage(message, success = false) {
    authMessage.textContent = message;
    authMessage.classList.toggle("success", success);
}

// ==========================================
// АВТОРИЗАЦИЯ
// ==========================================

function setAuthMode(mode) {
    authMode = mode;
    authForm.reset();
    showAuthMessage("");

    if (mode === "login") {
        authTitle.textContent = "Вход в систему";
        authDescription.textContent =
            "Войдите, чтобы продолжить работу с панелью.";
        authSubmit.textContent = "Войти";
        authSwitch.textContent =
            "Нет аккаунта? Зарегистрироваться";
    } else {
        authTitle.textContent = "Регистрация";
        authDescription.textContent =
            "Создайте аккаунт для доступа к панели.";
        authSubmit.textContent = "Зарегистрироваться";
        authSwitch.textContent =
            "Уже есть аккаунт? Войти";
    }
}

authSwitch.addEventListener("click", () => {
    setAuthMode(authMode === "login" ? "register" : "login");
});

authForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = authEmail.value.trim();
    const password = authPassword.value;

    authSubmit.disabled = true;
    authSubmit.textContent = "Подождите...";

    try {
        if (authMode === "login") {
            const { error } = await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

        } else {
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            if (!data.session) {
                showAuthMessage(
                    "Аккаунт создан. Если подтверждение почты включено в Supabase, подтвердите адрес.",
                    true
                );
            }
        }
    } catch (error) {
        console.error(error);
        showAuthMessage(getErrorMessage(error));
    } finally {
        authSubmit.disabled = false;
        authSubmit.textContent =
            authMode === "login" ? "Войти" : "Зарегистрироваться";
    }
});

function getErrorMessage(error) {
    const message = String(error?.message || "").toLowerCase();

    if (message.includes("invalid login credentials")) {
        return "Неверная почта или пароль.";
    }

    if (message.includes("email not confirmed")) {
        return "Электронная почта не подтверждена.";
    }

    if (message.includes("user already registered")) {
        return "Этот аккаунт уже зарегистрирован.";
    }

    if (message.includes("password")) {
        return "Проверьте пароль. Минимум 6 символов.";
    }

    return error?.message || "Произошла ошибка.";
}

// ==========================================
// СЕССИЯ
// ==========================================

async function handleSession(session) {
    if (sessionLoading) return;

    sessionLoading = true;

    try {
        if (!session) {
            currentUser = null;
            people = [];

            stopRealtime();

            app.classList.add("hidden");
            authScreen.classList.remove("hidden");

            updateAddButton();
            return;
        }

        currentUser = session.user;

        authScreen.classList.add("hidden");
        app.classList.remove("hidden");

        updateAccountInfo();

        await loadPeople();
        startRealtime();

    } catch (error) {
        console.error("Ошибка сессии:", error);

        currentUser = null;

        await supabaseClient.auth.signOut();

        authScreen.classList.remove("hidden");
        app.classList.add("hidden");

        showAuthMessage("Не удалось загрузить данные.");
    } finally {
        sessionLoading = false;
    }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
    setTimeout(() => handleSession(session), 0);
});

function updateAccountInfo() {
    userRoleElement.textContent = "ДОСТУП К ПАНЕЛИ";
    updateAddButton();
}

// ==========================================
// КНОПКА ДОБАВЛЕНИЯ
// ==========================================

function updateAddButton() {
    const visible = currentTab === "lists" && currentUser !== null;

    addButton.classList.toggle("hidden", !visible);
}

// ==========================================
// ВЫХОД
// ==========================================

logoutButton.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        showToast("Не удалось выйти.");
        console.error(error);
    }
});

// ==========================================
// ЗАГРУЗКА ДАННЫХ
// ==========================================

async function loadPeople() {
    const { data, error } = await supabaseClient
        .from("people")
        .select("id, nick, type, created_at")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        showToast("Не удалось загрузить список.");
        return;
    }

    people = (data || []).filter(person =>
        person &&
        typeof person.nick === "string" &&
        Object.prototype.hasOwnProperty.call(PERSON_TYPES, person.type)
    );

    render();
}

// ==========================================
// REALTIME
// ==========================================

function startRealtime() {
    stopRealtime();

    peopleChannel = supabaseClient
        .channel("grand-activity-people")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "people"
            },
            () => loadPeople()
        )
        .subscribe();
}

function stopRealtime() {
    if (peopleChannel) {
        supabaseClient.removeChannel(peopleChannel);
        peopleChannel = null;
    }
}

// ==========================================
// ЗАЩИТА HTML
// ==========================================

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// ==========================================
// МЕНЮ
// ==========================================

function openDrawer() {
    drawer.classList.add("open");
    drawerOverlay.classList.add("open");
}

function closeDrawer() {
    drawer.classList.remove("open");
    drawerOverlay.classList.remove("open");
}

menuButton.addEventListener("click", openDrawer);
drawerClose.addEventListener("click", closeDrawer);
drawerOverlay.addEventListener("click", closeDrawer);

function setupMenu() {
    document.querySelectorAll(".menu-item").forEach(button => {
        button.addEventListener("click", () => {
            const tab = button.dataset.tab;

            if (!TAB_SETTINGS[tab]) return;

            currentTab = tab;
            searchQuery = "";
            searchInput.value = "";

            closeDrawer();
            render();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    });
}

// ==========================================
// СТАТИСТИКА
// ==========================================

function updateStats() {
    const count = type =>
        people.filter(person => person.type === type).length;

    document.getElementById("totalCount").textContent = people.length;
    document.getElementById("curatorCount").textContent = count("curator");
    document.getElementById("candidateCount").textContent = count("candidate");
    document.getElementById("juniorCandidateCount").textContent =
        count("juniorCandidate");
}

// ==========================================
// ОТОБРАЖЕНИЕ
// ==========================================

function render() {
    const settings = TAB_SETTINGS[currentTab];

    sectionTitle.textContent = settings.title;
    sectionDescription.textContent = settings.description;

    document.querySelectorAll(".menu-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.tab === currentTab
        );
    });

    updateAddButton();
    updateStats();
    renderList();
}

function renderList() {
    const settings = TAB_SETTINGS[currentTab];

    let filteredPeople = settings.type
        ? people.filter(person => person.type === settings.type)
        : [...people];

    if (searchQuery) {
        filteredPeople = filteredPeople.filter(person =>
            person.nick.toLowerCase().includes(searchQuery)
        );
    }

    if (filteredPeople.length === 0) {
        renderEmpty();
        return;
    }

    listContainer.innerHTML = filteredPeople.map(person => {
        const type = PERSON_TYPES[person.type];

        const nickname = escapeHTML(person.nick);
        const firstLetter = escapeHTML(person.nick.charAt(0).toUpperCase());

        const statusClass =
            person.type === "candidate" ? "candidate" :
            person.type === "juniorCandidate" ? "junior-candidate" : "";

        return `
            <div class="person-card">
                <div class="person-info">
                    <div class="avatar">${firstLetter}</div>
                    <div>
                        <div class="person-name">${nickname}</div>
                        ${
                            currentTab === "lists"
                                ? `<span class="person-status ${statusClass}">${type.label}</span>`
                                : ""
                        }
                    </div>
                </div>

                ${
                    currentTab === "lists" && currentUser
                        ? `<button type="button" class="delete-btn" data-delete="${escapeHTML(person.id)}">Удалить</button>`
                        : ""
                }
            </div>
        `;
    }).join("");

    listContainer.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", () => {
            deletePerson(button.dataset.delete);
        });
    });
}

function renderEmpty() {
    let title = "Ничего не найдено";
    let description = "Попробуйте изменить поисковый запрос.";

    if (!searchQuery) {
        if (currentTab === "lists") {
            title = "Список пуст";
            description = "Нажмите «Добавить», чтобы создать первую запись.";
        } else {
            const type = TAB_SETTINGS[currentTab].type;
            title = PERSON_TYPES[type].emptyTitle;
            description = PERSON_TYPES[type].emptyDescription;
        }
    }

    listContainer.innerHTML = `
        <div class="empty">
            <div class="empty-icon">📋</div>
            <h3>${title}</h3>
            <p>${description}</p>
        </div>
    `;
}

// ==========================================
// ПОИСК
// ==========================================

searchInput.addEventListener("input", event => {
    searchQuery = event.target.value.trim().toLowerCase();
    renderList();
});

// ==========================================
// МОДАЛЬНОЕ ОКНО
// ==========================================

function openModal() {
    if (currentTab !== "lists" || !currentUser) return;

    addForm.reset();
    modal.classList.remove("hidden");
    nicknameInput.focus();
}

function closeModal() {
    modal.classList.add("hidden");
}

addButton.addEventListener("click", openModal);

document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelButton").addEventListener("click", closeModal);

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeDrawer();
        closeModal();
    }
});

// ==========================================
// ДОБАВЛЕНИЕ ИГРОВОГО НИКА
// ==========================================

addForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser || currentTab !== "lists") {
        showToast("Необходимо войти в аккаунт.");
        return;
    }

    const nick = nicknameInput.value.trim();
    const type = personTypeSelect.value;

    if (!nick) {
        showToast("Введите игровой ник!");
        return;
    }

    if (!Object.prototype.hasOwnProperty.call(PERSON_TYPES, type)) {
        showToast("Выберите категорию!");
        return;
    }

    const exists = people.some(person =>
        person.nick.toLowerCase() === nick.toLowerCase()
    );

    if (exists) {
        showToast("Такой ник уже существует!");
        return;
    }

    submitAdd.disabled = true;
    submitAdd.textContent = "Добавление...";

    try {
        const { data, error } = await supabaseClient
            .from("people")
            .insert({
                nick: nick,
                type: type,
                created_by: currentUser.id
            })
            .select("id, nick, type, created_at")
            .single();

        if (error) throw error;

        people.unshift(data);

        closeModal();
        render();

        showToast(PERSON_TYPES[type].success);

    } catch (error) {
        console.error("Ошибка добавления:", error);

        if (error.code === "23505") {
            showToast("Такой ник уже существует!");
        } else {
            showToast("Не удалось добавить ник. Проверьте права Supabase.");
        }
    } finally {
        submitAdd.disabled = false;
        submitAdd.textContent = "Добавить";
    }
});

// ==========================================
// УДАЛЕНИЕ
// ==========================================

async function deletePerson(id) {
    if (!currentUser || currentTab !== "lists") return;

    const person = people.find(item => item.id === id);
    if (!person) return;

    if (!confirm(`Удалить ник ${person.nick}? Он исчезнет из всех разделов.`)) {
        return;
    }

    const { error } = await supabaseClient
        .from("people")
        .delete()
        .eq("id", id);

    if (error) {
        console.error(error);
        showToast("Не удалось удалить ник. Проверьте права Supabase.");
        return;
    }

    people = people.filter(item => item.id !== id);

    render();
    showToast("Ник удалён из всех разделов!");
}

// ==========================================
// ЗАПУСК
// ==========================================

async function init() {
    setupMenu();
    setAuthMode("login");

    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        console.error(error);
        showAuthMessage("Не удалось проверить сессию.");
        return;
    }

    await handleSession(data.session);
}

init();
