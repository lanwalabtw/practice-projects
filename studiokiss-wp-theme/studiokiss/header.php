<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
  <meta charset="<?php bloginfo('charset'); ?>" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>

<header class="site-header">
  <div class="header-top">
    <div class="container header-top-inner">
      <div class="header-contacts">
        <a href="tel:+74957891234">📞 +7 (495) 789-12-34</a>
        <a href="mailto:hello@studiokiss.ru">✉ hello@studiokiss.ru</a>
      </div>
      <div class="header-socials" aria-label="Социальные сети">
        <a href="https://vk.com" target="_blank" rel="noopener" class="soc-btn" title="VK">VK</a>
        <a href="https://t.me" target="_blank" rel="noopener" class="soc-btn" title="Telegram">TG</a>
        <a href="https://youtube.com" target="_blank" rel="noopener" class="soc-btn" title="YouTube">YT</a>
      </div>
    </div>
  </div>

  <div class="container header-main">
    <a class="brand" href="<?php echo esc_url(home_url('/')); ?>">
      <span class="brand-mark">SK</span>
      <span class="brand-text">
        <strong>StudioKiss</strong>
        <small>Фотостудия</small>
      </span>
    </a>

    <button class="burger" id="burgerBtn" aria-label="Открыть меню" aria-expanded="false">
      <span></span><span></span><span></span>
    </button>

    <nav class="main-nav" id="mainNav" aria-label="Основная навигация">
      <?php
      if (has_nav_menu('primary')) {
          wp_nav_menu(array(
              'theme_location' => 'primary',
              'container'      => false,
              'menu_class'     => 'nav-list',
              'fallback_cb'    => false,
          ));
      } else {
      ?>
        <ul class="nav-list">
          <li><a href="<?php echo esc_url(home_url('/')); ?>">Главная</a></li>
          <li><a href="<?php echo esc_url(home_url('/o-nas/')); ?>">О нас</a></li>
          <li><a href="<?php echo esc_url(home_url('/galereya-rabot/')); ?>">Галерея работ</a></li>
          <li><a href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>">Заказать мероприятие</a></li>
          <li><a href="<?php echo esc_url(home_url('/nashi-uslugi/')); ?>">Наши услуги</a></li>
          <li><a href="<?php echo esc_url(home_url('/interernye-studii/')); ?>">Интерьерные студии</a></li>
          <li><a href="<?php echo esc_url(home_url('/kontakty/')); ?>">Контакты</a></li>
        </ul>
      <?php } ?>
    </nav>
  </div>
</header>
<main class="site-main">
