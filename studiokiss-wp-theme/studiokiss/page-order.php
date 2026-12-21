<?php
/* Template Name: Заказать мероприятие */
get_header();
$order_status = sanitize_text_field($_GET['order_status'] ?? '');
?>
<section class="page-hero"><div class="container"><span class="eyebrow">Онлайн-заявка</span><h1>Заказать мероприятие</h1></div></section>
<section class="section order-section" id="order-event">
  <div class="container order-grid">
    <div class="order-info">
      <h2>Расскажите о вашей идее</h2>
      <p>Подберём оптимальный интерьерный зал, световую схему и команду под ваш бюджет и дату.</p>
    </div>
    <form class="order-form" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
      <input type="hidden" name="action" value="studiokiss_order" />
      <?php wp_nonce_field('sk_order_action', 'sk_order_nonce'); ?>
      <?php if ($order_status === 'ok') : ?><div class="alert-success">Спасибо! Заявка отправлена.</div><?php endif; ?>
      <div class="form-group">
        <label>Мероприятие *</label>
        <select name="event_type" required>
          <option value="">Выберите тип мероприятия</option>
          <option value="Индивидуальная фотосессия">Индивидуальная фотосессия</option>
          <option value="Свадебная / Love Story съёмка">Свадебная / Love Story съёмка</option>
          <option value="Семейная фотосессия">Семейная фотосессия</option>
          <option value="Коммерческая съёмка">Коммерческая съёмка</option>
          <option value="Аренда зала">Аренда зала</option>
        </select>
      </div>
      <div class="form-group"><label>ФИО *</label><input type="text" name="full_name" required placeholder="Иванова Анна Сергеевна" /></div>
      <div class="form-row">
        <div class="form-group"><label>Телефон *</label><input type="tel" name="phone" required placeholder="+7 (999) 123-45-67" /></div>
        <div class="form-group"><label>Электронная почта *</label><input type="email" name="email" required placeholder="anna@example.ru" /></div>
      </div>
      <div class="form-group"><label>Предполагаемая дата *</label><input type="date" name="event_date" required /></div>
      <button type="submit" class="btn btn-primary btn-block">Отправить</button>
    </form>
  </div>
</section>
<?php get_footer(); ?>
