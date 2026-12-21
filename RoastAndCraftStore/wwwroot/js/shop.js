function showToast(message) {
    const toastEl = document.getElementById('liveToast');
    const bodyEl = document.getElementById('liveToastBody');
    if (!toastEl || !bodyEl) return;
    bodyEl.textContent = message;
    const toast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2500 });
    toast.show();
}

function updateHeaderCart(totalCount, totalPrice) {
    const countEl = document.getElementById('headerCartCount');
    const priceEl = document.getElementById('headerCartPrice');
    if (countEl) countEl.textContent = totalCount;
    if (priceEl) priceEl.textContent = Number(totalPrice).toLocaleString('ru-RU') + ' ₽';
}

document.addEventListener('DOMContentLoaded', () => {
    // 1. Добавление в корзину без перезагрузки (AJAX fetch)
    document.querySelectorAll('.btn-add-cart').forEach(btn => {
        btn.addEventListener('click', async () => {
            const productId = parseInt(btn.dataset.productId);
            const res = await fetch('/api/ShopApi/cart/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId, quantity: 1 })
            });
            const data = await res.json();
            if (data.success) {
                updateHeaderCart(data.totalCount, data.totalPrice);
            }
            showToast(data.message);
        });
    });

    // 2. Изменение количества товаров на странице корзины (AJAX fetch)
    document.querySelectorAll('.btn-cart-delta').forEach(btn => {
        btn.addEventListener('click', async () => {
            const productId = parseInt(btn.dataset.productId);
            const delta = parseInt(btn.dataset.delta);
            const res = await fetch('/api/ShopApi/cart/update', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId, delta })
            });
            const data = await res.json();
            if (data.success) {
                updateHeaderCart(data.totalCount, data.totalPrice);
                if (data.totalCount === 0) {
                    location.reload();
                    return;
                }
                const row = document.querySelector(`.cart-row[data-product-id="${productId}"]`);
                const updatedItem = data.items.find(i => i.productId === productId);
                if (!updatedItem && row) {
                    row.remove();
                } else if (row && updatedItem) {
                    row.querySelector('.item-qty').textContent = updatedItem.quantity;
                    row.querySelector('.item-line-total').textContent = Number(updatedItem.lineTotal).toLocaleString('ru-RU');
                }
                const sumCount = document.getElementById('cartSummaryCount');
                const sumPrice = document.getElementById('cartSummaryPrice');
                if (sumCount) sumCount.textContent = data.totalCount + ' шт.';
                if (sumPrice) sumPrice.textContent = Number(data.totalPrice).toLocaleString('ru-RU');
            } else {
                showToast(data.message);
            }
        });
    });

    // 3. Лайки на товар без перезагрузки (AJAX fetch)
    document.querySelectorAll('.btn-like').forEach(btn => {
        btn.addEventListener('click', async () => {
            const productId = parseInt(btn.dataset.productId);
            const res = await fetch(`/api/ShopApi/like/${productId}`, { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                const icon = btn.querySelector('i');
                const count = btn.querySelector('.like-count');
                if (count) count.textContent = data.likesCount;
                if (data.isLiked) {
                    btn.classList.remove('text-muted');
                    btn.classList.add('text-danger');
                    if (icon) icon.className = 'bi bi-heart-fill';
                } else {
                    btn.classList.remove('text-danger');
                    btn.classList.add('text-muted');
                    if (icon) icon.className = 'bi bi-heart';
                }
                showToast(data.message);
            }
        });
    });

    // 4. Сравнение товаров (AJAX fetch)
    document.querySelectorAll('.btn-compare, .btn-compare-remove').forEach(btn => {
        btn.addEventListener('click', async () => {
            const productId = parseInt(btn.dataset.productId);
            const res = await fetch(`/api/ShopApi/compare/${productId}`, { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                const badge = document.getElementById('headerCompareBadge');
                if (badge) badge.textContent = data.count;
                if (btn.classList.contains('btn-compare-remove')) {
                    location.reload();
                    return;
                }
                if (data.added) {
                    btn.classList.remove('btn-light', 'text-muted');
                    btn.classList.add('btn-warning');
                } else {
                    btn.classList.remove('btn-warning');
                    btn.classList.add('btn-light', 'text-muted');
                }
            }
            showToast(data.message);
        });
    });
});
