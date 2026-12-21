<?php
/* Template Name: Контакты */
get_header();
?>
<section class="page-hero">
  <div class="container">
    <span class="eyebrow">Связь с нами</span>
    <h1>Контакты</h1>
  </div>
</section>

<section class="section">
  <div class="container contacts-grid">
    <div class="contact-card">
      <h2>Фотостудия «StudioKiss»</h2>
      <p>Мы находимся в 5 минутах ходьбы от станции метро «Парк культуры». Для клиентов предусмотрена бесплатная парковка во дворе.</p>
      <ul class="contact-list">
        <li><strong>Адрес:</strong> 119021, г. Москва, ул. Остоженка, д. 25, стр. 2</li>
        <li><strong>Телефон:</strong> <a href="tel:+74957891234">+7 (495) 789-12-34</a></li>
        <li><strong>Мобильный / WhatsApp:</strong> <a href="tel:+79251112233">+7 (925) 111-22-33</a></li>
        <li><strong>Email:</strong> <a href="mailto:hello@studiokiss.ru">hello@studiokiss.ru</a></li>
        <li><strong>Режим работы:</strong> Ежедневно с 08:00 до 23:00 (по предварительной записи)</li>
      </ul>
      <div class="header-socials" style="margin-top:16px">
        <a href="https://vk.com" target="_blank" rel="noopener" class="soc-btn dark">VK</a>
        <a href="https://t.me" target="_blank" rel="noopener" class="soc-btn dark">TG</a>
        <a href="https://youtube.com" target="_blank" rel="noopener" class="soc-btn dark">YT</a>
      </div>
    </div>
    <div class="map-placeholder">
      <div class="map-pin">📍</div>
      <h3>ул. Остоженка, д. 25, стр. 2</h3>
      <p>г. Москва, м. Парк культуры</p>
      <a href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>" class="btn btn-primary sm">Записаться на визит</a>
    </div>
  </div>
</section>
<?php get_footer(); ?>
