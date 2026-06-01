let cart = [];
let currentUser = localStorage.getItem("user");

// --- ACCOUNT SYSTEM ---
function register() {
    fetch("/register", { method: "POST", body: JSON.stringify({ user: regU.value, pass: regP.value }) })
    .then(() => alert("Registration Successful! Now Login."));
}

function login() {
    fetch("/login", { method: "POST", body: JSON.stringify({ user: logU.value, pass: logP.value }) })
    .then(r => r.text().then(role => {
        if(r.ok) {
            localStorage.setItem("user", logU.value);
            role === "admin" ? location.href="/admin" : location.href="/shop";
        } else alert("Invalid Credentials");
    }));
}

// --- STORE LOGIC ---
function loadStore() {
    document.getElementById("welcomeUser").innerText = currentUser;
    fetch("/view").then(r => r.json()).then(data => {
        window.allMeds = data;
        renderItems(data);
    });
    loadMyOrders();
}

function renderItems(data) {
    let html = "";
    data.forEach(m => {
        html += `<div class="card">
            <h3>${m.name}</h3>
            <p>Category: <b>${m.cat}</b> | Price: <b>$${m.price}</b></p>
            <p>Stock Available: <span style="color:${m.qty < 5 ? 'red':'green'}">${m.qty}</span></p>
            <button class="btn btn-red" onclick="addToCart('${m.name}', ${m.price}, ${m.qty})">Add to Cart</button>
        </div>`;
    });
    document.getElementById("productGrid").innerHTML = html;
}

function searchFilter() {
    let q = searchInput.value.toLowerCase();
    let c = catFilter.value;
    let filtered = window.allMeds.filter(m => m.name.toLowerCase().includes(q) && (c === 'All' || m.cat === c));
    renderItems(filtered);
}

// --- CART SYSTEM ---
function addToCart(name, price, stock) {
    let item = cart.find(i => i.name === name);
    if(item) {
        if(item.qty < stock) item.qty++;
        else alert("Out of stock!");
    } else cart.push({name, price, qty: 1});
    updateCartUI();
}

function updateCartUI() {
    document.getElementById("cartCount").innerText = cart.length;
    let h = "<h2>Shopping Cart</h2>";
    let total = 0;
    cart.forEach((i, idx) => {
        total += i.price * i.qty;
        h += `<div class="card">
            <b>${i.name}</b> - $${i.price} 
            <input type="number" value="${i.qty}" style="width:50px" onchange="cart[${idx}].qty=this.value; updateCartUI()">
            <button onclick="cart.splice(${idx},1); updateCartUI()" style="color:red">Remove</button>
        </div>`;
    });
    h += `<h3>Total: $${total}</h3><button class="btn btn-red" style="width:100%" onclick="checkout()">Place Order</button>`;
    h += `<br><br><button onclick="document.getElementById('cartPanel').style.display='none'">Close</button>`;
    document.getElementById("cartPanel").innerHTML = h;
}

function checkout() {
    let itemsStr = cart.map(i => `${i.name}x${i.qty}`).join(';');
    let total = cart.reduce((s, i) => s + (i.price * i.qty), 0);
    fetch("/order", {
        method: "POST",
        body: JSON.stringify({ user: currentUser, total: total.toString(), items: itemsStr })
    }).then(() => { alert("Order Placed!"); cart=[]; updateCartUI(); loadStore(); });
}

function loadMyOrders() {
    fetch("/all_orders").then(r => r.json()).then(data => {
        let filtered = data.filter(o => o.user === currentUser);
        let h = "<h3>My Order History</h3>";
        filtered.forEach(o => {
            h += `<div class="card">ID: ${o.id} | Items: ${o.items} | Status: <span class="status-pending">${o.status}</span></div>`;
        });
        document.getElementById("orderHistory").innerHTML = h;
    });
}