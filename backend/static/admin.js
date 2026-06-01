// Global variables
let currentMedicines = [];
let currentOrders = [];
let editMode = false;
let editingMedId = null;

// ========== AUTHENTICATION CHECK ==========
function checkAuth() {
    const user = localStorage.getItem("user");
    if (!user) {
        window.location.href = "/";
        return false;
    }
    return true;
}

function logout() {
    localStorage.removeItem("user");
    window.location.href = "/";
}

// ========== LOAD ADMIN DATA ==========
function loadAdminData() {
    if (!checkAuth()) return;
    
    loadAnalytics();
    loadInventory();
    loadOrders();
}

function loadAnalytics() {
    fetch("/analytics")
        .then(r => r.json())
        .then(data => {
            document.getElementById('statMedicines').textContent = data.totalMedicines || 0;
            document.getElementById('statLowStock').textContent = data.lowStock || 0;
            document.getElementById('statOrders').textContent = data.totalOrders || 0;
            document.getElementById('statRevenue').textContent = '$' + (data.totalRevenue || 0).toFixed(2);
        })
        .catch(err => console.error('Analytics error:', err));
}

function loadInventory() {
    fetch("/view")
        .then(r => r.json())
        .then(data => {
            currentMedicines = data;
            renderInventoryTable(data);
        })
        .catch(err => {
            console.error(err);
            showNotification('Failed to load inventory', 'error');
        });
}

function renderInventoryTable(medicines) {
    const tbody = document.getElementById('inventoryTable');
    
    if (medicines.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #999;">No medicines in inventory</td></tr>';
        return;
    }
    
    let html = '';
    medicines.forEach(med => {
        const stock = parseInt(med.qty);
        const stockStatus = stock === 0 ? 'Out of Stock' : stock < 10 ? 'Low Stock' : 'In Stock';
        const stockClass = stock === 0 ? 'status-cancelled' : stock < 10 ? 'status-pending' : 'status-completed';
        
        html += `
            <tr>
                <td><strong>${med.id}</strong></td>
                <td>${med.name}</td>
                <td>${med.cat}</td>
                <td><strong>$${parseFloat(med.price).toFixed(2)}</strong></td>
                <td><strong>${stock}</strong></td>
                <td><span class="order-status ${stockClass}">${stockStatus}</span></td>
                <td class="action-btns">
                    <button class="btn btn-sm btn-primary" onclick="editMedicine('${med.id}')">✏️ Edit</button>
                    <button class="btn btn-sm btn-outline" style="color: var(--danger); border-color: var(--danger);" 
                            onclick="deleteMedicine('${med.id}', '${med.name}')">🗑️ Delete</button>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

function loadOrders() {
    fetch("/all_orders")
        .then(r => r.json())
        .then(data => {
            currentOrders = data;
            renderOrdersTable(data);
        })
        .catch(err => {
            console.error(err);
            showNotification('Failed to load orders', 'error');
        });
}

function renderOrdersTable(orders) {
    const tbody = document.getElementById('ordersTable');
    
    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: #999;">No orders yet</td></tr>';
        return;
    }
    
    let html = '';
    orders.reverse().forEach(order => {
        const statusClass = order.status.toLowerCase().replace(' ', '-');
        
        html += `
            <tr>
                <td><strong>${order.id}</strong></td>
                <td>${order.user}</td>
                <td>${order.items}</td>
                <td><strong>$${parseFloat(order.total).toFixed(2)}</strong></td>
                <td>${order.timestamp || 'N/A'}</td>
                <td><span class="order-status status-${statusClass}">${order.status}</span></td>
                <td class="action-btns">
                    ${order.status === 'Pending' ? `
                        <button class="btn btn-sm" style="background: var(--success); color: white;" 
                                onclick="updateOrderStatus('${order.id}', 'Completed')">✓ Complete</button>
                        <button class="btn btn-sm" style="background: var(--danger); color: white;" 
                                onclick="updateOrderStatus('${order.id}', 'Cancelled')">✗ Cancel</button>
                    ` : '<span style="color: #999;">No actions</span>'}
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

// ========== TAB SWITCHING ==========
function switchAdminTab(tab) {
    document.querySelectorAll('.admin-tab').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.admin-section').forEach(section => section.classList.remove('active'));
    
    if (tab === 'inventory') {
        document.querySelector('.admin-tab:first-child').classList.add('active');
        document.getElementById('inventorySection').classList.add('active');
    } else {
        document.querySelector('.admin-tab:last-child').classList.add('active');
        document.getElementById('ordersSection').classList.add('active');
    }
}

// ========== MEDICINE MANAGEMENT ==========
function showAddMedicineModal() {
    editMode = false;
    editingMedId = null;
    document.getElementById('modalTitle').textContent = 'Add New Medicine';
    document.getElementById('medId').value = 'MED' + Date.now();
    document.getElementById('medId').readOnly = false;
    document.getElementById('medName').value = '';
    document.getElementById('medCat').value = 'Tablet';
    document.getElementById('medPrice').value = '';
    document.getElementById('medQty').value = '';
    
    document.getElementById('medicineModal').classList.add('active');
}

function editMedicine(id) {
    const medicine = currentMedicines.find(m => m.id === id);
    if (!medicine) return;
    
    editMode = true;
    editingMedId = id;
    document.getElementById('modalTitle').textContent = 'Edit Medicine';
    document.getElementById('medId').value = medicine.id;
    document.getElementById('medId').readOnly = true;
    document.getElementById('medName').value = medicine.name;
    document.getElementById('medCat').value = medicine.cat;
    document.getElementById('medPrice').value = medicine.price;
    document.getElementById('medQty').value = medicine.qty;
    
    document.getElementById('medicineModal').classList.add('active');
}

function saveMedicine() {
    const id = document.getElementById('medId').value.trim();
    const name = document.getElementById('medName').value.trim();
    const cat = document.getElementById('medCat').value;
    const price = document.getElementById('medPrice').value.trim();
    const qty = document.getElementById('medQty').value.trim();
    
    if (!id || !name || !price || !qty) {
        showNotification('Please fill in all fields', 'error');
        return;
    }
    
    const medicineData = { id, name, cat, price, qty };
    const endpoint = editMode ? "/update_medicine" : "/add_medicine";
    
    fetch(endpoint, {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(medicineData)
    })
    .then(response => {
        if (response.ok) {
            showNotification(editMode ? 'Medicine updated successfully!' : 'Medicine added successfully!', 'success');
            closeModal();
            loadAnalytics();
            loadInventory();
        } else {
            showNotification('Operation failed!', 'error');
        }
    })
    .catch(err => {
        console.error(err);
        showNotification('Network error!', 'error');
    });
}

function deleteMedicine(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    
    fetch("/delete_medicine", {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
    })
    .then(response => {
        if (response.ok) {
            showNotification('Medicine deleted successfully!', 'success');
            loadAnalytics();
            loadInventory();
        } else {
            showNotification('Delete failed!', 'error');
        }
    })
    .catch(err => {
        console.error(err);
        showNotification('Network error!', 'error');
    });
}

// ========== ORDER MANAGEMENT ==========
function updateOrderStatus(orderId, newStatus) {
    fetch("/update_order_status", {
        method: "POST",
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: orderId, status: newStatus })
    })
    .then(response => {
        if (response.ok) {
            showNotification(`Order ${newStatus.toLowerCase()}!`, 'success');
            loadAnalytics();
            loadOrders();
        } else {
            showNotification('Failed to update order', 'error');
        }
    })
    .catch(err => {
        console.error(err);
        showNotification('Network error!', 'error');
    });
}

// ========== MODAL MANAGEMENT ==========
function closeModal() {
    document.getElementById('medicineModal').classList.remove('active');
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('medicineModal');
    if (event.target === modal) {
        closeModal();
    }
}

// ========== NOTIFICATIONS ==========
function showNotification(message, type = 'info') {
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.className = `notification ${type} show`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// Initialize on page load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAdminData);
} else {
    loadAdminData();
}