/* =====================================================
   SALES PRO - PROFESSIONAL SALES MANAGEMENT SYSTEM
===================================================== */

const KEYS = {
    darkMode: "sales_pro_dark"
};


/* =====================================================
   DATA
===================================================== */

let products = [];
let sales = [];
let expenses = [];
let customers = [];
let currentUser = null;
let saveQueue = Promise.resolve();


/* =====================================================
   STORAGE
===================================================== */

async function api(url, options = {}) {
    const response = await fetch(url, {
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        ...options
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "تعذر الاتصال بالخادم.");
    return result;
}

function isAdmin() { return currentUser?.role === "admin"; }

function requireAdmin() {
    if (isAdmin()) return true;
    showToast("هذه العملية متاحة للمدير فقط.", "error");
    return false;
}

async function saveAll() {
    if (!isAdmin()) return;
    const snapshot = JSON.stringify({ data: { products, sales, expenses, customers } });
    saveQueue = saveQueue.then(() => api("/api/data", { method: "PUT", body: snapshot })).catch(async error => {
        showToast(error.message, "error");
        await loadApplicationData();
    });
    return saveQueue;
}

async function loadApplicationData() {
    const result = await api("/api/data");
    products = result.data.products;
    sales = result.data.sales;
    expenses = result.data.expenses;
    customers = result.data.customers;
}


/* =====================================================
   HELPERS
===================================================== */

function money(value) {

    return `${Number(value || 0).toFixed(2)} ج.م`;
}


function number(value) {

    return Number(value || 0);
}


function generateId(prefix = "ID") {

    return `${prefix}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
}


function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


function showToast(message, type = "normal") {

    const toast =
        document.getElementById("toast");

    if (!toast) return;

    toast.textContent = message;

    if (type === "success") {

        toast.style.background = "#16a34a";

    } else if (type === "error") {

        toast.style.background = "#dc2626";

    } else {

        toast.style.background = "#222";
    }

    toast.classList.add("show");

    clearTimeout(window.toastTimer);

    window.toastTimer =
        setTimeout(() => {

            toast.classList.remove("show");

        }, 2800);
}


/* =====================================================
   DATE
===================================================== */

function updateDate() {

    const element =
        document.getElementById("todayDate");

    if (!element) return;

    element.textContent =
        new Date().toLocaleDateString(
            "ar-EG",
            {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
            }
        );
}


function formatDate(date) {

    return new Date(date).toLocaleString(
        "ar-EG",
        {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
        }
    );
}


/* =====================================================
   NAVIGATION
===================================================== */

function showSection(sectionId, button = null) {

    document
        .querySelectorAll(".section")
        .forEach(section => {

            section.classList.remove("active");

        });


    const section =
        document.getElementById(sectionId);

    if (section) {

        section.classList.add("active");
    }


    document
        .querySelectorAll(".nav-item")
        .forEach(item => {

            item.classList.remove("active");

        });


    if (button) {

        button.classList.add("active");

    } else {

        const buttonFound =
            document.querySelector(
                `.nav-item[onclick*="'${sectionId}'"]`
            );

        if (buttonFound) {

            buttonFound.classList.add("active");
        }
    }


    closeSidebar();


    if (sectionId === "dashboard") {

        updateDashboard();
    }

    if (sectionId === "products") {

        renderProducts();
    }

    if (sectionId === "sale") {

        updateSaleProductList();

        updateCustomerList();

        updateSalePrice();
    }

    if (sectionId === "sales") {

        renderSales();
    }

    if (sectionId === "expenses") {

        renderExpenses();
    }

    if (sectionId === "customers") {

        renderCustomers();
    }

    if (sectionId === "profits") {

        renderProfits();
    }

    if (sectionId === "calculator") {

        calculateProfit();
    }
}


function showSectionByName(sectionId) {

    showSection(sectionId);
}


/* =====================================================
   SIDEBAR
===================================================== */

function toggleSidebar() {

    document
        .getElementById("sidebar")
        ?.classList.toggle("open");

    document
        .getElementById("overlay")
        ?.classList.toggle("show");
}


function closeSidebar() {

    document
        .getElementById("sidebar")
        ?.classList.remove("open");

    document
        .getElementById("overlay")
        ?.classList.remove("show");
}


/* =====================================================
   PRODUCT
===================================================== */

const productForm =
    document.getElementById("productForm");


productForm?.addEventListener(
    "submit",
    function(event) {

        event.preventDefault();


        const name =
            document
                .getElementById("productName")
                .value
                .trim();


        const code =
            document
                .getElementById("productCode")
                .value
                .trim();


        const buyPrice =
            number(
                document
                    .getElementById("buyPrice")
                    .value
            );


        const sellPrice =
            number(
                document
                    .getElementById("sellPrice")
                    .value
            );


        const stock =
            number(
                document
                    .getElementById("stock")
                    .value
            );


        const minStock =
            number(
                document
                    .getElementById("minStock")
                    .value
            );


        const category =
            document
                .getElementById("category")
                .value
                .trim() || "عام";


        const unit =
            document
                .getElementById("unit")
                .value;


        if (!name) {

            showToast(
                "اكتب اسم المنتج",
                "error"
            );

            return;
        }


        if (
            buyPrice < 0 ||
            sellPrice < 0 ||
            stock < 0 ||
            minStock < 0
        ) {

            showToast(
                "تأكد من صحة البيانات",
                "error"
            );

            return;
        }


        if (sellPrice < buyPrice) {

            if (
                !confirm(
                    "سعر البيع أقل من سعر الشراء، هل تريد المتابعة؟"
                )
            ) {

                return;
            }
        }


        if (
            code &&
            products.some(
                product =>
                    product.code.toLowerCase() ===
                    code.toLowerCase()
            )
        ) {

            showToast(
                "كود المنتج مستخدم بالفعل",
                "error"
            );

            return;
        }


        const product = {

            id: generateId("PRD"),

            name,

            code:
                code ||
                `PRD-${Date.now()
                    .toString()
                    .slice(-6)}`,

            buyPrice,

            sellPrice,

            stock,

            minStock,

            category,

            unit,

            createdAt:
                new Date().toISOString()
        };


        products.push(product);

        saveAll();


        productForm.reset();

        document.getElementById(
            "minStock"
        ).value = 5;


        updateEverything();


        showToast(
            "تم إضافة المنتج بنجاح ✅",
            "success"
        );

    }
);


/* =====================================================
   PRODUCT LIST
===================================================== */

function getStockStatus(product) {

    if (product.stock <= 0) {

        return {
            text: "نفد المخزون",
            className: "badge-red"
        };
    }


    if (
        product.stock <=
        number(product.minStock || 5)
    ) {

        return {
            text: "مخزون منخفض",
            className: "badge-orange"
        };
    }


    return {
        text: "متوفر",
        className: "badge-green"
    };
}


function renderProducts() {

    const table =
        document.getElementById(
            "productsTable"
        );

    if (!table) return;


    const search =
        document
            .getElementById("productSearch")
            ?.value
            .trim()
            .toLowerCase() || "";


    const filter =
        document
            .getElementById("stockFilter")
            ?.value || "all";


    let filtered =
        products.filter(product => {

            const matchesSearch =
                product.name
                    .toLowerCase()
                    .includes(search) ||

                product.code
                    .toLowerCase()
                    .includes(search) ||

                product.category
                    .toLowerCase()
                    .includes(search);


            let matchesFilter = true;


            if (filter === "available") {

                matchesFilter =
                    product.stock >
                    number(product.minStock || 5);

            }


            if (filter === "low") {

                matchesFilter =
                    product.stock > 0 &&
                    product.stock <=
                    number(product.minStock || 5);
            }


            if (filter === "out") {

                matchesFilter =
                    product.stock <= 0;
            }


            return (
                matchesSearch &&
                matchesFilter
            );
        });


    if (filtered.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="9"
                    class="empty-state">
                    لا توجد منتجات
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        filtered.map(product => {

            const status =
                getStockStatus(product);


            const unitProfit =
                product.sellPrice -
                product.buyPrice;


            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(product.name)}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(product.code)}
                    </td>

                    <td>
                        ${escapeHTML(product.category)}
                    </td>

                    <td>
                        ${money(product.buyPrice)}
                    </td>

                    <td>
                        ${money(product.sellPrice)}
                    </td>

                    <td class="${
                        unitProfit >= 0
                            ? "text-green"
                            : "text-red"
                    }">
                        ${money(unitProfit)}
                    </td>

                    <td>
                        ${product.stock}
                        ${escapeHTML(product.unit)}
                    </td>

                    <td>
                        <span class="badge ${
                            status.className
                        }">
                            ${status.text}
                        </span>
                    </td>

                    <td>

                        <button
                            class="btn btn-danger btn-small"
                            onclick="deleteProduct('${product.id}')">
                            حذف
                        </button>

                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   DELETE PRODUCT
===================================================== */

function deleteProduct(productId) {

    if (!requireAdmin()) return;

    const product =
        products.find(
            item => item.id === productId
        );

    if (!product) return;


    const hasSales =
        sales.some(
            sale =>
                sale.productId === productId
        );


    let message =
        `هل تريد حذف المنتج "${product.name}"؟`;


    if (hasSales) {

        message +=
            "\n\nالمنتج لديه مبيعات سابقة. سيتم حذف المنتج فقط ولن يتم حذف سجل المبيعات.";
    }


    if (!confirm(message)) return;


    products =
        products.filter(
            item => item.id !== productId
        );


    saveAll();

    updateEverything();


    showToast(
        "تم حذف المنتج",
        "success"
    );
}


/* =====================================================
   SALE PRODUCT LIST
===================================================== */

function updateSaleProductList() {

    const select =
        document.getElementById(
            "saleProduct"
        );

    if (!select) return;


    const current =
        select.value;


    select.innerHTML = `
        <option value="">
            -- اختر المنتج --
        </option>
    `;


    products
        .filter(product => product.stock > 0)
        .forEach(product => {

            const option =
                document.createElement("option");


            option.value =
                product.id;


            option.textContent =
                `${product.name} — المتاح: ${product.stock}`;


            select.appendChild(option);
        });


    if (
        products.some(
            product =>
                product.id === current &&
                product.stock > 0
        )
    ) {

        select.value = current;
    }


    updateSalePrice();
}


/* =====================================================
   CUSTOMER LIST IN SALE
===================================================== */

function updateCustomerList() {

    const select =
        document.getElementById(
            "saleCustomer"
        );

    if (!select) return;


    const current =
        select.value;


    select.innerHTML = `
        <option value="">
            عميل نقدي
        </option>
    `;


    customers.forEach(customer => {

        const option =
            document.createElement("option");


        option.value =
            customer.id;


        option.textContent =
            customer.name;


        select.appendChild(option);
    });


    select.value = current;
}


/* =====================================================
   SALE CALCULATION
===================================================== */

function updateSalePrice() {

    const productId =
        document.getElementById(
            "saleProduct"
        )?.value;


    const quantity =
        number(
            document.getElementById(
                "saleQuantity"
            )?.value
        );


    const priceInput =
        document.getElementById(
            "salePrice"
        );


    const totalInput =
        document.getElementById(
            "saleTotal"
        );


    const costInput =
        document.getElementById(
            "saleCost"
        );


    const profitInput =
        document.getElementById(
            "saleProfit"
        );


    const summaryTotal =
        document.getElementById(
            "saleSummaryTotal"
        );


    const summaryProfit =
        document.getElementById(
            "saleSummaryProfit"
        );


    if (
        !priceInput ||
        !totalInput ||
        !costInput ||
        !profitInput
    ) return;


    const product =
        products.find(
            item => item.id === productId
        );


    if (!product) {

        priceInput.value = "";

        totalInput.value =
            money(0);

        costInput.value =
            money(0);

        profitInput.value =
            money(0);

        if (summaryTotal) {

            summaryTotal.textContent =
                money(0);
        }

        if (summaryProfit) {

            summaryProfit.textContent =
                money(0);
        }

        return;
    }


    const total =
        product.sellPrice *
        quantity;


    const cost =
        product.buyPrice *
        quantity;


    const profit =
        total - cost;


    priceInput.value =
        product.sellPrice.toFixed(2);


    totalInput.value =
        money(total);


    costInput.value =
        money(cost);


    profitInput.value =
        money(profit);


    if (summaryTotal) {

        summaryTotal.textContent =
            money(total);
    }


    if (summaryProfit) {

        summaryProfit.textContent =
            money(profit);


        summaryProfit.style.color =
            profit >= 0
                ? "#16a34a"
                : "#dc2626";
    }
}


document
    .getElementById("saleProduct")
    ?.addEventListener(
        "change",
        updateSalePrice
    );


document
    .getElementById("saleQuantity")
    ?.addEventListener(
        "input",
        updateSalePrice
    );


/* =====================================================
   RECORD SALE
===================================================== */

const saleForm =
    document.getElementById(
        "saleForm"
    );


saleForm?.addEventListener(
    "submit",
    function(event) {

        event.preventDefault();


        const productId =
            document.getElementById(
                "saleProduct"
            ).value;


        const quantity =
            number(
                document.getElementById(
                    "saleQuantity"
                ).value
            );


        const customerId =
            document.getElementById(
                "saleCustomer"
            ).value;


        const paymentMethod =
            document.getElementById(
                "paymentMethod"
            ).value;


        const product =
            products.find(
                item =>
                    item.id === productId
            );


        if (!product) {

            showToast(
                "اختر المنتج أولًا",
                "error"
            );

            return;
        }


        if (
            !quantity ||
            quantity < 1
        ) {

            showToast(
                "أدخل كمية صحيحة",
                "error"
            );

            return;
        }


        if (
            quantity >
            product.stock
        ) {

            showToast(
                `الكمية غير متوفرة. المتاح: ${product.stock}`,
                "error"
            );

            return;
        }


        const customer =
            customers.find(
                item =>
                    item.id === customerId
            );


        const total =
            product.sellPrice *
            quantity;


        const cost =
            product.buyPrice *
            quantity;


        const profit =
            total - cost;


        const sale = {

            id: generateId("SALE"),

            productId:
                product.id,

            productName:
                product.name,

            customerId:
                customerId || null,

            customerName:
                customer
                    ? customer.name
                    : "عميل نقدي",

            quantity,

            unitPrice:
                product.sellPrice,

            total,

            cost,

            profit,

            paymentMethod,

            date:
                new Date().toISOString()
        };


        sales.unshift(sale);


        product.stock -=
            quantity;


        saveAll();


        saleForm.reset();


        document.getElementById(
            "saleQuantity"
        ).value = 1;


        updateEverything();


        showToast(
            "تم تسجيل البيع بنجاح 🛒",
            "success"
        );


        showSectionByName(
            "dashboard"
        );
    }
);


/* =====================================================
   PAYMENT
===================================================== */

function paymentName(method) {

    const names = {

        cash: "نقدي",

        card: "بطاقة",

        wallet: "محفظة",

        transfer: "تحويل",

        credit: "آجل"
    };


    return (
        names[method] ||
        method ||
        "نقدي"
    );
}


/* =====================================================
   SALES TABLE
===================================================== */

function renderSales() {

    const table =
        document.getElementById(
            "salesTable"
        );

    if (!table) return;


    const search =
        document
            .getElementById(
                "salesSearch"
            )
            ?.value
            .trim()
            .toLowerCase() || "";


    const dateFilter =
        document
            .getElementById(
                "salesDateFilter"
            )
            ?.value || "";


    const filtered =
        sales.filter(sale => {

            const matchesSearch =
                sale.productName
                    .toLowerCase()
                    .includes(search) ||

                sale.customerName
                    .toLowerCase()
                    .includes(search);


            let matchesDate = true;


            if (dateFilter) {

                const saleDate =
                    new Date(sale.date)
                        .toISOString()
                        .slice(0, 10);


                matchesDate =
                    saleDate ===
                    dateFilter;
            }


            return (
                matchesSearch &&
                matchesDate
            );
        });


    if (filtered.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="9"
                    class="empty-state">
                    لا توجد مبيعات
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        filtered.map(sale => {

            const resultClass =
                sale.profit >= 0
                    ? "text-green"
                    : "text-red";


            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                sale.productName
                            )}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(
                            sale.customerName
                        )}
                    </td>

                    <td>
                        ${sale.quantity}
                    </td>

                    <td>
                        ${money(sale.total)}
                    </td>

                    <td>
                        ${money(sale.cost)}
                    </td>

                    <td class="${resultClass}">
                        ${
                            sale.profit >= 0
                                ? "+"
                                : ""
                        }
                        ${money(sale.profit)}
                    </td>

                    <td>
                        ${paymentName(
                            sale.paymentMethod
                        )}
                    </td>

                    <td>
                        ${formatDate(
                            sale.date
                        )}
                    </td>

                    <td>

                        <button
                            class="btn btn-danger btn-small"
                            onclick="deleteSale('${sale.id}')">
                            حذف
                        </button>

                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   DELETE SALE
===================================================== */

function deleteSale(saleId) {

    if (!requireAdmin()) return;

    const sale =
        sales.find(
            item =>
                item.id === saleId
        );


    if (!sale) return;


    if (
        !confirm(
            "هل تريد حذف عملية البيع؟ سيتم إرجاع الكمية للمخزون."
        )
    ) {

        return;
    }


    const product =
        products.find(
            item =>
                item.id ===
                sale.productId
        );


    if (product) {

        product.stock +=
            sale.quantity;
    }


    sales =
        sales.filter(
            item =>
                item.id !== saleId
        );


    saveAll();

    updateEverything();


    showToast(
        "تم حذف البيع وإرجاع الكمية للمخزون ✅",
        "success"
    );
}


/* =====================================================
   EXPENSES
===================================================== */

const expenseForm =
    document.getElementById(
        "expenseForm"
    );


expenseForm?.addEventListener(
    "submit",
    function(event) {

        event.preventDefault();


        const name =
            document.getElementById(
                "expenseName"
            ).value.trim();


        const amount =
            number(
                document.getElementById(
                    "expenseAmount"
                ).value
            );


        const category =
            document.getElementById(
                "expenseCategory"
            ).value;


        if (!name || amount <= 0) {

            showToast(
                "أدخل بيانات المصروف بشكل صحيح",
                "error"
            );

            return;
        }


        expenses.unshift({

            id: generateId("EXP"),

            name,

            amount,

            category,

            date:
                new Date().toISOString()
        });


        saveAll();


        expenseForm.reset();


        updateEverything();


        showToast(
            "تم إضافة المصروف بنجاح 💸",
            "success"
        );
    }
);


/* =====================================================
   EXPENSE TABLE
===================================================== */

function renderExpenses() {

    const table =
        document.getElementById(
            "expensesTable"
        );


    if (!table) return;


    const total =
        expenses.reduce(
            (sum, expense) =>
                sum + number(
                    expense.amount
                ),
            0
        );


    const totalElement =
        document.getElementById(
            "expensesTotal"
        );


    if (totalElement) {

        totalElement.textContent =
            money(total);
    }


    if (expenses.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5"
                    class="empty-state">
                    لا توجد مصروفات
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        expenses.map(expense => {

            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                expense.name
                            )}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(
                            expense.category
                        )}
                    </td>

                    <td class="text-red">
                        ${money(
                            expense.amount
                        )}
                    </td>

                    <td>
                        ${formatDate(
                            expense.date
                        )}
                    </td>

                    <td>

                        <button
                            class="btn btn-danger btn-small"
                            onclick="deleteExpense('${expense.id}')">
                            حذف
                        </button>

                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   DELETE EXPENSE
===================================================== */

function deleteExpense(expenseId) {

    if (!requireAdmin()) return;

    if (
        !confirm(
            "هل تريد حذف هذا المصروف؟"
        )
    ) return;


    expenses =
        expenses.filter(
            expense =>
                expense.id !==
                expenseId
        );


    saveAll();

    updateEverything();


    showToast(
        "تم حذف المصروف",
        "success"
    );
}


/* =====================================================
   CUSTOMERS
===================================================== */

const customerForm =
    document.getElementById(
        "customerForm"
    );


customerForm?.addEventListener(
    "submit",
    function(event) {

        event.preventDefault();


        const name =
            document.getElementById(
                "customerName"
            ).value.trim();


        const phone =
            document.getElementById(
                "customerPhone"
            ).value.trim();


        if (!name) {

            showToast(
                "اكتب اسم العميل",
                "error"
            );

            return;
        }


        customers.push({

            id: generateId("CUS"),

            name,

            phone,

            createdAt:
                new Date().toISOString()
        });


        saveAll();


        customerForm.reset();


        updateEverything();


        showToast(
            "تم إضافة العميل 👤",
            "success"
        );
    }
);


/* =====================================================
   CUSTOMERS TABLE
===================================================== */

function renderCustomers() {

    const table =
        document.getElementById(
            "customersTable"
        );


    if (!table) return;


    if (customers.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5"
                    class="empty-state">
                    لا يوجد عملاء
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        customers.map(customer => {

            const customerSales =
                sales.filter(
                    sale =>
                        sale.customerId ===
                        customer.id
                );


            const total =
                customerSales.reduce(
                    (sum, sale) =>
                        sum +
                        number(
                            sale.total
                        ),
                    0
                );


            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                customer.name
                            )}
                        </strong>
                    </td>

                    <td>
                        ${escapeHTML(
                            customer.phone ||
                            "-"
                        )}
                    </td>

                    <td>
                        ${customerSales.length}
                    </td>

                    <td>
                        ${money(total)}
                    </td>

                    <td>

                        <button
                            class="btn btn-danger btn-small"
                            onclick="deleteCustomer('${customer.id}')">
                            حذف
                        </button>

                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   DELETE CUSTOMER
===================================================== */

function deleteCustomer(customerId) {

    if (!requireAdmin()) return;

    if (
        sales.some(
            sale =>
                sale.customerId ===
                customerId
        )
    ) {

        showToast(
            "لا يمكن حذف عميل لديه مبيعات مسجلة",
            "error"
        );

        return;
    }


    if (
        !confirm(
            "هل تريد حذف العميل؟"
        )
    ) return;


    customers =
        customers.filter(
            customer =>
                customer.id !==
                customerId
        );


    saveAll();

    updateEverything();


    showToast(
        "تم حذف العميل",
        "success"
    );
}


/* =====================================================
   FINANCIAL CALCULATIONS
===================================================== */

function calculateFinancials() {

    const totalSales =
        sales.reduce(
            (sum, sale) =>
                sum +
                number(sale.total),
            0
        );


    const totalCost =
        sales.reduce(
            (sum, sale) =>
                sum +
                number(sale.cost),
            0
        );


    const grossProfit =
        totalSales -
        totalCost;


    const totalExpenses =
        expenses.reduce(
            (sum, expense) =>
                sum +
                number(expense.amount),
            0
        );


    const netProfit =
        grossProfit -
        totalExpenses;


    return {

        totalSales,

        totalCost,

        grossProfit,

        totalExpenses,

        netProfit
    };
}


/* =====================================================
   PROFITS
===================================================== */

function renderProfits() {

    const financials =
        calculateFinancials();


    setText(
        "profitSales",
        money(
            financials.totalSales
        )
    );


    setText(
        "profitCost",
        money(
            financials.totalCost
        )
    );


    setText(
        "profitGross",
        money(
            financials.grossProfit
        )
    );


    setText(
        "profitExpenses",
        money(
            financials.totalExpenses
        )
    );


    setText(
        "profitNet",
        money(
            financials.netProfit
        )
    );


    const table =
        document.getElementById(
            "profitsTable"
        );


    if (!table) return;


    if (sales.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5"
                    class="empty-state">
                    لا توجد عمليات بيع
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        sales.map(sale => {

            const className =
                sale.profit >= 0
                    ? "text-green"
                    : "text-red";


            return `
                <tr>

                    <td>
                        ${escapeHTML(
                            sale.productName
                        )}
                    </td>

                    <td>
                        ${sale.quantity}
                    </td>

                    <td>
                        ${money(
                            sale.total
                        )}
                    </td>

                    <td>
                        ${money(
                            sale.cost
                        )}
                    </td>

                    <td class="${className}">
                        ${money(
                            sale.profit
                        )}
                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   DASHBOARD
===================================================== */

function updateDashboard() {

    const financials =
        calculateFinancials();


    setText(
        "totalSales",
        money(
            financials.totalSales
        )
    );


    setText(
        "totalProfit",
        money(
            financials.grossProfit
        )
    );


    setText(
        "totalExpenses",
        money(
            financials.totalExpenses
        )
    );


    setText(
        "netProfit",
        money(
            financials.netProfit
        )
    );


    setText(
        "totalProducts",
        products.length
    );


    setText(
        "totalTransactions",
        sales.length
    );


    renderDashboardSales();

    renderLowStock();
}


function renderDashboardSales() {

    const table =
        document.getElementById(
            "dashboardSales"
        );


    if (!table) return;


    const latest =
        sales.slice(0, 5);


    if (latest.length === 0) {

        table.innerHTML = `
            <tr>
                <td colspan="5"
                    class="empty-state">
                    لا توجد مبيعات حتى الآن
                </td>
            </tr>
        `;

        return;
    }


    table.innerHTML =
        latest.map(sale => {

            const className =
                sale.profit >= 0
                    ? "text-green"
                    : "text-red";


            return `
                <tr>

                    <td>
                        <strong>
                            ${escapeHTML(
                                sale.productName
                            )}
                        </strong>
                    </td>

                    <td>
                        ${sale.quantity}
                    </td>

                    <td>
                        ${money(
                            sale.total
                        )}
                    </td>

                    <td class="${className}">
                        ${money(
                            sale.profit
                        )}
                    </td>

                    <td>
                        ${formatDate(
                            sale.date
                        )}
                    </td>

                </tr>
            `;

        }).join("");
}


/* =====================================================
   LOW STOCK
===================================================== */

function renderLowStock() {

    const container =
        document.getElementById(
            "lowStockList"
        );


    if (!container) return;


    const low =
        products.filter(
            product =>
                product.stock <=
                number(
                    product.minStock || 5
                )
        );


    if (low.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                ✅ كل المنتجات لديها مخزون جيد
            </div>
        `;

        return;
    }


    container.innerHTML =
        low.slice(0, 6)
            .map(product => {

                return `
                    <div class="low-stock-item">

                        <div>

                            <strong>
                                ${escapeHTML(
                                    product.name
                                )}
                            </strong>

                            <small>
                                الحد الأدنى:
                                ${product.minStock || 5}
                            </small>

                        </div>

                        <span class="stock-number">
                            ${product.stock}
                        </span>

                    </div>
                `;

            }).join("");
}


/* =====================================================
   CALCULATOR
===================================================== */

function calculateProfit() {

    const buy =
        number(
            document.getElementById(
                "calcBuy"
            )?.value
        );


    const sell =
        number(
            document.getElementById(
                "calcSell"
            )?.value
        );


    const quantity =
        number(
            document.getElementById(
                "calcQuantity"
            )?.value
        );


    const unitProfit =
        sell - buy;


    const totalProfit =
        unitProfit *
        quantity;


    const margin =
        sell > 0
            ? (unitProfit / sell) * 100
            : 0;


    const markup =
        buy > 0
            ? (unitProfit / buy) * 100
            : 0;


    setText(
        "calcUnitProfit",
        money(unitProfit)
    );


    setText(
        "calcTotalProfit",
        money(totalProfit)
    );


    setText(
        "calcMargin",
        `${margin.toFixed(2)}%`
    );


    setText(
        "calcMarkup",
        `${markup.toFixed(2)}%`
    );
}


/* =====================================================
   SIMPLE CALCULATOR
===================================================== */

function runCalculator() {

    const input =
        document.getElementById(
            "simpleCalc"
        );


    const result =
        document.getElementById(
            "calculatorResult"
        );


    if (!input || !result) return;


    const expression =
        input.value.trim();


    if (!expression) {

        result.textContent =
            "اكتب عملية حسابية";

        return;
    }


    /*
       نسمح فقط بالأرقام
       والعمليات الرياضية الأساسية.
    */

    if (
        !/^[0-9+\-*/().%\s]+$/
            .test(expression)
    ) {

        result.textContent =
            "عملية غير صالحة";

        return;
    }


    try {

        const answer =
            Function(
                `"use strict"; return (${expression})`
            )();


        if (
            !Number.isFinite(
                answer
            )
        ) {

            throw new Error();
        }


        result.textContent =
            Number(answer)
                .toLocaleString(
                    "ar-EG",
                    {
                        maximumFractionDigits: 8
                    }
                );

    } catch {

        result.textContent =
            "تعذر حساب العملية";
    }
}


/* =====================================================
   DARK MODE
===================================================== */

function toggleDarkMode() {

    document.body.classList.toggle(
        "dark"
    );


    const isDark =
        document.body.classList.contains(
            "dark"
        );


    localStorage.setItem(
        KEYS.darkMode,
        isDark
            ? "true"
            : "false"
    );
}


function loadDarkMode() {

    if (
        localStorage.getItem(
            KEYS.darkMode
        ) === "true"
    ) {

        document.body.classList.add(
            "dark"
        );
    }
}


/* =====================================================
   EXPORT DATA
===================================================== */

function exportData() {

    const backup = {

        version: 1,

        exportedAt:
            new Date().toISOString(),

        products,

        sales,

        expenses,

        customers
    };


    const blob =
        new Blob(
            [
                JSON.stringify(
                    backup,
                    null,
                    2
                )
            ],
            {
                type:
                    "application/json"
            }
        );


    const url =
        URL.createObjectURL(blob);


    const link =
        document.createElement(
            "a"
        );


    link.href = url;

    link.download =
        `sales-pro-backup-${new Date()
            .toISOString()
            .slice(0, 10)}.json`;


    link.click();


    URL.revokeObjectURL(url);


    showToast(
        "تم تصدير النسخة الاحتياطية 📤",
        "success"
    );
}


/* =====================================================
   IMPORT DATA
===================================================== */

function importData(event) {

    if (!requireAdmin()) {
        event.target.value = "";
        return;
    }

    const file =
        event.target.files[0];


    if (!file) return;


    const reader =
        new FileReader();


    reader.onload =
        function(e) {

            try {

                const data =
                    JSON.parse(
                        e.target.result
                    );


                if (
                    !data.products ||
                    !data.sales ||
                    !data.expenses ||
                    !data.customers
                ) {

                    throw new Error(
                        "invalid"
                    );
                }


                if (
                    !confirm(
                        "استيراد النسخة سيستبدل البيانات الحالية. هل تريد المتابعة؟"
                    )
                ) {

                    return;
                }


                products =
                    data.products;

                sales =
                    data.sales;

                expenses =
                    data.expenses;

                customers =
                    data.customers;


                saveAll();

                updateEverything();


                showToast(
                    "تم استيراد البيانات بنجاح 📥",
                    "success"
                );

            } catch {

                showToast(
                    "ملف النسخة الاحتياطية غير صالح",
                    "error"
                );
            }

        };


    reader.readAsText(file);


    event.target.value = "";
}


/* =====================================================
   PRINT REPORT
===================================================== */

function printReport() {

    showSectionByName(
        "profits"
    );


    setTimeout(
        () => window.print(),
        200
    );
}


/* =====================================================
   UTILITY
===================================================== */

function setText(id, value) {

    const element =
        document.getElementById(id);


    if (element) {

        element.textContent =
            value;
    }
}


/* =====================================================
   AUTHENTICATION AND ACCESS CONTROL
===================================================== */

function setAuthMessage(message = "", type = "") {
    const element = document.getElementById("authMessage");
    element.textContent = message;
    element.className = `auth-message ${type}`;
}

function switchAuthTab(tab) {
    document.querySelectorAll("[data-auth-tab]").forEach(button =>
        button.classList.toggle("active", button.dataset.authTab === tab)
    );
    document.getElementById("loginForm").classList.toggle("hidden", tab !== "login");
    document.getElementById("registerForm").classList.toggle("hidden", tab !== "register");
    setAuthMessage();
}

function showApplication(user) {
    currentUser = user;
    document.body.classList.toggle("is-admin", isAdmin());
    document.getElementById("currentUserName").textContent = user.name;
    document.getElementById("currentUserRole").textContent = isAdmin() ? "مدير النظام" : "حساب قراءة فقط";
    document.getElementById("authScreen").classList.add("hidden");
    if (!isAdmin()) showToast("تم تسجيل الدخول بحساب قراءة فقط.");
}

function showAuthScreen() {
    currentUser = null;
    document.body.classList.remove("is-admin");
    document.getElementById("authScreen").classList.remove("hidden");
    switchAuthTab("login");
}

async function logout() {
    await api("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => {});
    showAuthScreen();
}

async function changePassword() {
    const currentPassword = prompt("أدخل كلمة المرور الحالية:");
    if (currentPassword === null) return;
    const newPassword = prompt("أدخل كلمة المرور الجديدة (8 أحرف على الأقل):");
    if (newPassword === null) return;
    try {
        await api("/api/auth/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
        showToast("تم تغيير كلمة المرور بنجاح.", "success");
    } catch (error) { showToast(error.message, "error"); }
}

async function initializeAuthentication() {
    document.querySelectorAll("[data-auth-tab]").forEach(button => button.addEventListener("click", () => switchAuthTab(button.dataset.authTab)));
    document.getElementById("loginForm").addEventListener("submit", async event => {
        event.preventDefault(); setAuthMessage();
        try {
            const result = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: document.getElementById("loginEmail").value, password: document.getElementById("loginPassword").value }) });
            showApplication(result.user); await loadApplicationData(); updateEverything();
        } catch (error) { setAuthMessage(error.message, "error"); }
    });
    document.getElementById("registerForm").addEventListener("submit", async event => {
        event.preventDefault(); setAuthMessage();
        try {
            const result = await api("/api/auth/register", { method: "POST", body: JSON.stringify({ name: document.getElementById("registerName").value, email: document.getElementById("registerEmail").value, password: document.getElementById("registerPassword").value }) });
            showApplication(result.user); await loadApplicationData(); updateEverything();
        } catch (error) { setAuthMessage(error.message, "error"); }
    });
    document.addEventListener("submit", event => {
        if (!isAdmin() && !event.target.closest("#loginForm, #registerForm")) { event.preventDefault(); event.stopImmediatePropagation(); requireAdmin(); }
    }, true);
    document.addEventListener("click", event => {
        const action = event.target.closest("button[onclick]");
        if (!isAdmin() && action && /delete|importData|addProduct|expenses/.test(action.getAttribute("onclick") || "")) { event.preventDefault(); event.stopImmediatePropagation(); requireAdmin(); }
    }, true);
    const result = await api("/api/auth/me");
    if (!result.user) return showAuthScreen();
    showApplication(result.user); await loadApplicationData(); updateEverything();
}


/* =====================================================
   UPDATE EVERYTHING
===================================================== */

function updateEverything() {

    updateDashboard();

    updateSaleProductList();

    updateCustomerList();

    renderProducts();

    renderSales();

    renderExpenses();

    renderCustomers();

    renderProfits();

    updateSalePrice();
}


/* =====================================================
   INITIALIZATION
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    async function() {

        loadDarkMode();

        updateDate();

        try {
            await initializeAuthentication();
            calculateProfit();
        } catch (error) {
            showAuthScreen();
            setAuthMessage("تعذر الاتصال بالخادم. شغّل التطبيق من خلال server.js.", "error");
        }

    }
);
