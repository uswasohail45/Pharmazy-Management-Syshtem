let products = [];
let cart = [];
const currentUser = localStorage.getItem("user");

function initShop() {
    if(!currentUser) window.location.href = "/";
    document.getElementById('userName').textContent = currentUser;
    fetchInventory();
    loadUserHistory();
}

function fetchInventory() {
    fetch("/view").then(r => r.json()).then(data => {
        products = data;
        renderProducts(data);
    });
}

function renderProducts(list) {
    let html = '';
    list.forEach(p => {
        const stock = parseInt(p.qty);
        const isLow = stock < 10 && stock > 0;
        html += `
            <div class="product-card">
                <span class="category-badge">${p.cat}</span>
                <span class="stock-tag" style="color:${stock > 0 ? (isLow?'#f57c00':'#2e7d32') : '#d32f2f'}">
                    ● ${stock > 0 ? (isLow ? 'Low Stock: ' + stock : 'In Stock') : 'Out of Stock'}
                </span>
                <h3 style="margin:10px 0">${p.name}</h3>
                <div style="font-size:22px; color:var(--primary); font-weight:bold; margin-bottom:15px">$${parseFloat(p.price).toFixed(2)}</div>
                
                <div style="display:flex; gap:10px">
                    <input type="number" id="qty_${p.id}" value="1" min="1" max="${stock}" 
                           style="width:60px; padding:8px; border-radius:8px; border:1px solid #ddd"
                           ${stock === 0 ? 'disabled' : ''}>
                    <button class="btn btn-red" style="flex:1" 
                            ${stock === 0 ? 'disabled' : ''} 
                            onclick="addToCart('${p.id}', '${p.name}', ${p.price}, ${stock})">
                        ${stock === 0 ? 'Sold Out' : 'Add to Cart'}
                    </button>
                </div>
            </div>`;
    });
    document.getElementById('productGrid').innerHTML = html;
}

// --- STRICT QUANTITY VALIDATION ---
function addToCart(id, name, price, maxStock) {
    const inputQty = parseInt(document.getElementById(`qty_${id}`).value);
    
    // Check 1: Is user trying to buy more than available?
    if (inputQty > maxStock) {
        showNotification(`Error: Only ${maxStock} items available in stock!`, "error");
        return;
    }

    let item = cart.find(i => i.id === id);
    if(item) {
        // Check 2: Total in cart shouldn't exceed stock
        if((item.qty + inputQty) > maxStock) {
            showNotification(`Cannot add more. Max stock reached!`, "error");
            return;
        }
        item.qty += inputQty;
    } else {
        cart.push({id, name, price, qty: inputQty, maxStock});
    }
    
    updateCartCount();
    showNotification(`Added ${inputQty} x ${name} to cart`, "success");
}

function updateCartCount() {
    document.getElementById('cartCount').innerText = cart.reduce((s, i) => s + i.qty, 0);
}

function toggleCart() {
    const p = document.getElementById('cartPanel');
    p.style.display = p.style.display === 'block' ? 'none' : 'block';
    renderCart();
}

function renderCart() {
    let h = '';
    let total = 0;
    cart.forEach((item, idx) => {
        total += item.price * item.qty;
        h += `<div style="padding:15px; border-bottom:1px solid #eee; display:flex; justify-content:space-between">
                <div>
                    <b>${item.name}</b><br>
                    <small>$${item.price} x ${item.qty}</small>
                </div>
                <button onclick="cart.splice(${idx},1); renderCart(); updateCartCount();" style="color:red; background:none; border:none; cursor:pointer">Remove</button>
              </div>`;
    });
    document.getElementById('cartItems').innerHTML = h || '<p style="text-align:center; color:#999">Your basket is empty</p>';
    document.getElementById('cartTotal').innerText = '$' + total.toFixed(2);
}

function placeOrder() {
    if(cart.length === 0) return;
    const items = cart.map(i => `${i.name}x${i.qty}`).join(';');
    const total = cart.reduce((s, i) => s + (i.price * i.qty), 0);

    fetch("/order", {
        method: "POST",
        body: JSON.stringify({ user: currentUser, total: total.toString(), items: items })
    }).then(res => {
        if(res.ok) {
            showNotification("Order Placed Successfully!", "success");
            cart = [];
            toggleCart();
            updateCartCount();
            fetchInventory(); 
            loadUserHistory();
        }
    });
}

// --- USER SPECIFIC ORDER HISTORY ---
function loadUserHistory() {
    fetch("/all_orders").then(r => r.json()).then(data => {
        const myOrders = data.filter(o => o.user === currentUser).reverse();
        let h = '';
        myOrders.forEach(o => {
            const statusClass = o.status.toLowerCase();
            h += `<tr>
                <td><b>${o.id}</b></td>
                <td style="font-size:13px">${o.items.replace(/;/g, ', ')}</td>
                <td><b>$${parseFloat(o.total).toFixed(2)}</b></td>
                <td><span class="order-status status-${statusClass}">${o.status}</span></td>
                <td>${o.timestamp || 'Just now'}</td>
            </tr>`;
        });
        document.getElementById('userOrderHistory').innerHTML = h || '<tr><td colspan="5" style="text-align:center">No orders yet</td></tr>';
    });
}

function logout() { localStorage.clear(); window.location.href = "/"; }

function showNotification(msg, type) {
    const n = document.getElementById('notification');
    n.textContent = msg; n.className = `notification show ${type}`;
    setTimeout(() => n.classList.remove('show'), 3000);
}