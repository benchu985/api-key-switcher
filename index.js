import {
    extension_settings,
    getContext,
} from "../../../extensions.js";
import {
    saveSettingsDebounced,
} from "../../../../script.js";

const extensionName = "api-key-switcher";

const defaultSettings = {
    savedProfiles: [],
};

const API_LABELS = {
    openai: "OpenAI",
    claude: "Claude",
    openrouter: "OpenRouter",
    custom: "Custom (OAI Compatible)",
    textgen: "Text Gen WebUI",
    kobold: "KoboldAI",
};

// ========== 工具函数 ==========

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}

function loadSettings() {
    extension_settings[extensionName] = extension_settings[extensionName] || {};
    if (!extension_settings[extensionName].savedProfiles) {
        extension_settings[extensionName].savedProfiles = [];
    }
}

function getProfiles() {
    return extension_settings[extensionName].savedProfiles || [];
}

function saveProfiles(profiles) {
    extension_settings[extensionName].savedProfiles = profiles;
    saveSettingsDebounced();
}

function maskKey(key) {
    if (!key) return "(无密钥)";
    if (key.length <= 12) return "****";
    return key.slice(0, 6) + "..." + key.slice(-4);
}

// ========== 获取当前 API 配置 ==========

function getCurrentApiConfig() {
    const mainApi = $("#main_api").val();

    let config = {
        mainApi: mainApi,
        chatCompletionSource: "",
        endpoint: "",
        apiKey: "",
        model: "",
        displayType: "",
    };

    if (mainApi === "openai") {
        const source = $("#chat_completion_source").val();
        config.chatCompletionSource = source;

        switch (source) {
            case "openai":
                config.endpoint = $("#openai_reverse_proxy").val() || "";
                config.apiKey = $("#api_key_openai").val() || "";
                config.model = $("#model_openai_select").val() || "";
                config.displayType = "OpenAI";
                break;
            case "claude":
                config.endpoint = $("#claude_reverse_proxy").val() || "";
                config.apiKey = $("#api_key_claude").val() || "";
                config.model = $("#model_claude_select").val() || "";
                config.displayType = "Claude";
                break;
            case "openrouter":
                config.endpoint = "https://openrouter.ai/api/v1";
                config.apiKey = $("#api_key_openrouter").val() || "";
                config.model = $("#model_openrouter_select").val() || "";
                config.displayType = "OpenRouter";
                break;
            case "custom":
                config.endpoint = $("#custom_api_url_text").val() || "";
                config.apiKey = $("#api_key_custom").val() || "";
                config.model = $("#custom_model_id").val() || "";
                config.displayType = "Custom OAI";
                break;
            default:
                config.displayType = source;
                break;
        }
    } else if (mainApi === "textgenerationwebui") {
        config.chatCompletionSource = "textgen";
        config.endpoint = $("#textgenerationwebui_api_url_text").val() || "";
        config.apiKey = $("#api_key_textgenerationwebui").val() || "";
        config.model = "";
        config.displayType = "Text Gen WebUI";
    } else if (mainApi === "kobold") {
        config.chatCompletionSource = "kobold";
        config.endpoint = $("#api_url_text").val() || "";
        config.apiKey = "";
        config.model = "";
        config.displayType = "KoboldAI";
    }

    return config;
}

// ========== 应用 API 配置 ==========

async function applyApiConfig(profile) {
    try {
        // 1. 设置主 API
        $("#main_api").val(profile.mainApi).trigger("change");
        await delay(350);

        if (profile.mainApi === "openai") {
            // 2. 设置来源
            $("#chat_completion_source").val(profile.chatCompletionSource).trigger("change");
            await delay(300);

            switch (profile.chatCompletionSource) {
                case "openai":
                    if (profile.endpoint) {
                        $("#openai_reverse_proxy").val(profile.endpoint).trigger("input");
                    }
                    $("#api_key_openai").val(profile.apiKey).trigger("input");
                    if (profile.model) {
                        $("#model_openai_select").val(profile.model).trigger("change");
                    }
                    break;
                case "claude":
                    if (profile.endpoint) {
                        $("#claude_reverse_proxy").val(profile.endpoint).trigger("input");
                    }
                    $("#api_key_claude").val(profile.apiKey).trigger("input");
                    if (profile.model) {
                        $("#model_claude_select").val(profile.model).trigger("change");
                    }
                    break;
                case "openrouter":
                    $("#api_key_openrouter").val(profile.apiKey).trigger("input");
                    if (profile.model) {
                        $("#model_openrouter_select").val(profile.model).trigger("change");
                    }
                    break;
                case "custom":
                    if (profile.endpoint) {
                        $("#custom_api_url_text").val(profile.endpoint).trigger("input");
                    }
                    $("#api_key_custom").val(profile.apiKey).trigger("input");
                    if (profile.model) {
                        $("#custom_model_id").val(profile.model).trigger("input");
                    }
                    break;
            }
        } else if (profile.mainApi === "textgenerationwebui") {
            if (profile.endpoint) {
                $("#textgenerationwebui_api_url_text").val(profile.endpoint).trigger("input");
            }
            if (profile.apiKey) {
                $("#api_key_textgenerationwebui").val(profile.apiKey).trigger("input");
            }
        } else if (profile.mainApi === "kobold") {
            if (profile.endpoint) {
                $("#api_url_text").val(profile.endpoint).trigger("input");
            }
        }

        // 3. 点击连接按钮
        await delay(300);
        $("#api_button").trigger("click");

        toastr.success(`已切换到: ${profile.name}`, "API 切换成功");
    } catch (err) {
        console.error("[api-key-switcher] 切换失败:", err);
        toastr.error("切换失败，请查看控制台", "错误");
    }
}

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ========== 弹窗 UI ==========

function createPopupHtml() {
    return `
    <div id="aks-popup" style="display:none;">
        <div class="aks-overlay"></div>
        <div class="aks-panel">
            <div class="aks-header">
                <h3><i class="fa-solid fa-key"></i> API 密钥管理</h3>
                <button id="aks-close" class="menu_button" title="关闭">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <div class="aks-toolbar">
                <button id="aks-save-current" class="menu_button menu_button_icon">
                    <i class="fa-solid fa-plus"></i> 保存当前配置
                </button>
            </div>
            <div id="aks-profiles-list" class="aks-list"></div>
        </div>
    </div>

    <div id="aks-edit-dialog" style="display:none;">
        <div class="aks-overlay"></div>
        <div class="aks-dialog">
            <h3 id="aks-edit-title">保存配置</h3>
            <input type="hidden" id="aks-edit-id">
            <input type="hidden" id="aks-edit-mainapi">
            <input type="hidden" id="aks-edit-source">
            <div class="aks-form-group">
                <label>配置名称 <span style="color:#f44;">*</span></label>
                <input type="text" id="aks-edit-name" class="text_pole" placeholder="例如: Claude 主力号">
            </div>
            <div class="aks-form-group">
                <label>API 类型</label>
                <input type="text" id="aks-edit-type-display" class="text_pole" readonly>
            </div>
            <div class="aks-form-group">
                <label>端点地址</label>
                <input type="text" id="aks-edit-endpoint" class="text_pole" placeholder="https://...">
            </div>
            <div class="aks-form-group">
                <label>API 密钥</label>
                <div class="aks-key-row">
                    <input type="password" id="aks-edit-key" class="text_pole" placeholder="sk-...">
                    <button id="aks-toggle-eye" class="menu_button" type="button">
                        <i class="fa-solid fa-eye"></i>
                    </button>
                </div>
            </div>
            <div class="aks-form-group">
                <label>模型</label>
                <input type="text" id="aks-edit-model" class="text_pole" placeholder="模型名称">
            </div>
            <div class="aks-dialog-btns">
                <button id="aks-edit-cancel" class="menu_button">取消</button>
                <button id="aks-edit-confirm" class="menu_button menu_button_icon">
                    <i class="fa-solid fa-save"></i> 保存
                </button>
            </div>
        </div>
    </div>`;
}

// ========== 渲染列表 ==========

function renderList() {
    const profiles = getProfiles();
    const container = $("#aks-profiles-list");
    container.empty();

    if (profiles.length === 0) {
        container.html(`
            <div class="aks-empty">
                <i class="fa-solid fa-inbox" style="font-size:2em;opacity:0.4;"></i>
                <p>暂无保存的配置</p>
                <p style="font-size:0.85em;opacity:0.6;">点击「保存当前配置」开始</p>
            </div>
        `);
        return;
    }

    profiles.forEach((p) => {
        const typeLabel = API_LABELS[p.chatCompletionSource] || p.displayType || p.chatCompletionSource;
        const item = $(`
            <div class="aks-item" data-id="${p.id}">
                <div class="aks-item-info" title="点击应用此配置">
                    <div class="aks-item-name">${escapeHtml(p.name)}</div>
                    <div class="aks-item-meta">
                        <span class="aks-tag">${escapeHtml(typeLabel)}</span>
                        <span class="aks-tag aks-tag-model">${escapeHtml(p.model || "默认")}</span>
                        <span class="aks-key-preview"><i class="fa-solid fa-key"></i> ${maskKey(p.apiKey)}</span>
                    </div>
                </div>
                <div class="aks-item-btns">
                    <button class="aks-btn-apply menu_button" title="应用"><i class="fa-solid fa-bolt"></i></button>
                    <button class="aks-btn-edit menu_button" title="编辑"><i class="fa-solid fa-pen"></i></button>
                    <button class="aks-btn-del menu_button" title="删除"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
        `);

        item.find(".aks-item-info").on("click", async () => {
            await applyApiConfig(p);
            closePopup();
        });

        item.find(".aks-btn-apply").on("click", async () => {
            await applyApiConfig(p);
            closePopup();
        });

        item.find(".aks-btn-edit").on("click", () => {
            openEditDialog(p);
        });

        item.find(".aks-btn-del").on("click", () => {
            if (confirm(`确定删除「${p.name}」吗？`)) {
                deleteProfile(p.id);
                renderList();
                toastr.info("已删除");
            }
        });

        container.append(item);
    });
}

function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ========== 编辑弹窗 ==========

function openEditDialog(profile) {
    const isNew = !profile;
    let config = profile;

    if (isNew) {
        config = getCurrentApiConfig();
    }

    $("#aks-edit-title").text(isNew ? "保存当前配置" : "编辑配置");
    $("#aks-edit-id").val(profile ? profile.id : "");
    $("#aks-edit-mainapi").val(config.mainApi || "");
    $("#aks-edit-source").val(config.chatCompletionSource || "");
    $("#aks-edit-name").val(profile ? profile.name : "");
    $("#aks-edit-type-display").val(config.displayType || API_LABELS[config.chatCompletionSource] || config.chatCompletionSource || "");
    $("#aks-edit-endpoint").val(config.endpoint || "");
    $("#aks-edit-key").val(config.apiKey || "").attr("type", "password");
    $("#aks-toggle-eye").find("i").removeClass("fa-eye-slash").addClass("fa-eye");
    $("#aks-edit-model").val(config.model || "");

    $("#aks-edit-dialog").fadeIn(150);
    $("#aks-edit-name").focus();
}

function closeEditDialog() {
    $("#aks-edit-dialog").fadeOut(150);
}

// ========== 主弹窗开关 ==========

function openPopup() {
    renderList();
    $("#aks-popup").fadeIn(200);
}

function closePopup() {
    $("#aks-popup").fadeOut(200);
}

// ========== 在魔法棒添加按钮 ==========

function addWandButton() {
    // 找到魔法棒菜单容器
    const wandContainer = $("#extensionsMenu");

    if (wandContainer.length === 0) {
        console.warn("[api-key-switcher] 未找到 #extensionsMenu，尝试备用方案");
        // 备用：直接加在 #form_sheld 或其他位置
        addFloatingButton();
        return;
    }

    // 检查是否已存在
    if ($("#aks-wand-btn").length > 0) return;

    const btn = $(`
        <div id="aks-wand-btn" class="list-group-item flex-container flexGap5">
            <div class="fa-solid fa-key extensionsMenuExtensionButton"></div>
            API 密钥切换
        </div>
    `);

    btn.on("click", () => {
        openPopup();
    });

    wandContainer.append(btn);
    console.log("[api-key-switcher] 魔法棒按钮已添加");
}

function addFloatingButton() {
    if ($("#aks-float-btn").length > 0) return;

    const btn = $(`
        <div id="aks-float-btn" title="API 密钥切换">
            <i class="fa-solid fa-key"></i>
        </div>
    `);

    btn.on("click", () => openPopup());
    $("body").append(btn);
}

// ========== 初始化 ==========

jQuery(async () => {
    loadSettings();

    // 添加 HTML
    $("body").append(createPopupHtml());

    // 绑定事件
    $("#aks-close, #aks-popup > .aks-overlay").on("click", closePopup);
    $("#aks-edit-cancel, #aks-edit-dialog > .aks-overlay").on("click", closeEditDialog);

    // 保存当前配置按钮
    $("#aks-save-current").on("click", () => {
        openEditDialog(null);
    });

    // 密钥显示切换
    $("#aks-toggle-eye").on("click", () => {
        const input = $("#aks-edit-key");
        const icon = $("#aks-toggle-eye i");
        if (input.attr("type") === "password") {
            input.attr("type", "text");
            icon.removeClass("fa-eye").addClass("fa-eye-slash");
        } else {
            input.attr("type", "password");
            icon.removeClass("fa-eye-slash").addClass("fa-eye");
        }
    });

    // 编辑保存确认
    $("#aks-edit-confirm").on("click", () => {
        const name = $("#aks-edit-name").val().trim();
        if (!name) {
            toastr.warning("请输入配置名称");
            $("#aks-edit-name").focus();
            return;
        }

        const editId = $("#aks-edit-id").val();
        const profileData = {
            name: name,
            mainApi: $("#aks-edit-mainapi").val(),
            chatCompletionSource: $("#aks-edit-source").val(),
            displayType: $("#aks-edit-type-display").val(),
            endpoint: $("#aks-edit-endpoint").val(),
            apiKey: $("#aks-edit-key").val(),
            model: $("#aks-edit-model").val(),
        };

        if (editId) {
            // 编辑已有
            const profiles = getProfiles();
            const idx = profiles.findIndex(p => p.id === editId);
            if (idx !== -1) {
                profiles[idx] = { ...profiles[idx], ...profileData };
                saveProfiles(profiles);
                toastr.success("配置已更新");
            }
        } else {
            // 新建
            profileData.id = generateId();
            profileData.createdAt = new Date().toISOString();
            const profiles = getProfiles();
            profiles.push(profileData);
            saveProfiles(profiles);
            toastr.success(`已保存: ${name}`);
        }

        closeEditDialog();
        renderList();
    });

    // 添加魔法棒按钮 (等待 UI 加载完毕)
    const maxAttempts = 20;
    let attempts = 0;
    const tryAddButton = setInterval(() => {
        attempts++;
        if ($("#extensionsMenu").length > 0 || attempts >= maxAttempts) {
            clearInterval(tryAddButton);
            addWandButton();
        }
    }, 500);

    console.log("[api-key-switcher] 扩展已加载");
});
