<?php
/**
 * Главная страница темы StudioKiss
 * Включает все обязательные блоки по ТЗ:
 * 1. Галерея работ (анимированный баннер)
 * 2. Блок меню (О нас, Наши услуги, Контакты)
 * 3. Наши услуги (строго не более 3 услуг)
 * 4. Интерьерные студии (анимированный баннер)
 * 5. Форма «Заказать мероприятие»
 */
get_header();

// Загрузка не более 3 услуг (из CPT или демо-данных)
$services_q = new WP_Query(array(
    'post_type'      => 'sk_service',
    'posts_per_page' => 3,
));
$default_services = array_slice(studiokiss_default_services(), 0, 3);
$default_studios  = studiokiss_default_studios();
$order_status     = sanitize_text_field($_GET['order_status'] ?? '');
?>

<!-- 1. ГАЛЕРЕЯ РАБОТ — АНИМИРОВАННЫЙ БАННЕР -->
<section class="hero-slider" data-slider="gallery" aria-label="Галерея работ">
  <div class="slides">
    <div class="slide active" style="background-image:url('<?php echo studiokiss_img('gallery-1.svg'); ?>')">
      <div class="slide-overlay">
        <div class="container slide-content">
          <span class="eyebrow">Галерея работ • Свадебные и романтические истории</span>
          <h1>Кадры, к которым хочется возвращаться</h1>
          <p>Нежный дневной свет, эстетика editorial и комфорт премиальной студии в сердце Москвы.</p>
          <div class="slide-actions">
            <a href="#order-event" class="btn btn-primary">Заказать мероприятие</a>
            <a href="<?php echo esc_url(home_url('/galereya-rabot/')); ?>" class="btn btn-light">Смотреть галерею</a>
          </div>
        </div>
      </div>
    </div>

    <div class="slide" style="background-image:url('<?php echo studiokiss_img('gallery-2.svg'); ?>')">
      <div class="slide-overlay">
        <div class="container slide-content">
          <span class="eyebrow">Галерея работ • Fashion & Editorial</span>
          <h1>Смелый стиль для вашего бренда и портфолио</h1>
          <p>Профессиональный свет Profoto, циклорама и команда стилистов для журнального результата.</p>
          <div class="slide-actions">
            <a href="<?php echo esc_url(home_url('/nashi-uslugi/')); ?>" class="btn btn-primary">Выбрать услугу</a>
            <a href="<?php echo esc_url(home_url('/interernye-studii/')); ?>" class="btn btn-light">Интерьерные залы</a>
          </div>
        </div>
      </div>
    </div>

    <div class="slide" style="background-image:url('<?php echo studiokiss_img('gallery-3.svg'); ?>')">
      <div class="slide-overlay">
        <div class="container slide-content">
          <span class="eyebrow">Галерея работ • Семейные истории</span>
          <h1>Тепло и искренние эмоции без лишней суеты</h1>
          <p>Уютные интерьеры с живыми цветами и мягкими оттенками для фотосессий с близкими.</p>
          <div class="slide-actions">
            <a href="#order-event" class="btn btn-primary">Забронировать дату</a>
            <a href="<?php echo esc_url(home_url('/o-nas/')); ?>" class="btn btn-light">О студии</a>
          </div>
        </div>
      </div>
    </div>
  </div>
  <button class="slider-arrow prev" aria-label="Предыдущий слайд">‹</button>
  <button class="slider-arrow next" aria-label="Следующий слайд">›</button>
  <div class="slider-dots"></div>
</section>

<!-- 2. БЛОК МЕНЮ: О НАС, НАШИ УСЛУГИ, КОНТАКТЫ -->
<section class="quick-menu-section">
  <div class="container">
    <div class="quick-menu-grid">
      <a class="quick-card" href="<?php echo esc_url(home_url('/o-nas/')); ?>">
        <span class="qc-num">01</span>
        <h3>О нас</h3>
        <p>Философия, команда и оборудование фотостудии «StudioKiss».</p>
        <span class="qc-link">Перейти →</span>
      </a>
      <a class="quick-card" href="<?php echo esc_url(home_url('/nashi-uslugi/')); ?>">
        <span class="qc-num">02</span>
        <h3>Наши услуги</h3>
        <p>Портретные, свадебные, семейные и коммерческие съёмки.</p>
        <span class="qc-link">Перейти →</span>
      </a>
      <a class="quick-card" href="<?php echo esc_url(home_url('/kontakty/')); ?>">
        <span class="qc-num">03</span>
        <h3>Контакты</h3>
        <p>Адрес в центре Москвы, телефоны, режим работы и email.</p>
        <span class="qc-link">Перейти →</span>
      </a>
    </div>
  </div>
</section>

<!-- 3. НАШИ УСЛУГИ (СТРОГО НЕ БОЛЕЕ 3 УСЛУГ) -->
<section class="section">
  <div class="container">
    <div class="section-head">
      <div>
        <span class="eyebrow dark">Прайс-лист</span>
        <h2>Наши услуги</h2>
      </div>
      <a href="<?php echo esc_url(home_url('/nashi-uslugi/')); ?>" class="btn btn-outline">Все услуги и фильтры →</a>
    </div>

    <div class="services-grid cols-3">
      <?php if ($services_q->have_posts()) : ?>
        <?php while ($services_q->have_posts()) : $services_q->the_post();
            $price = get_post_meta(get_the_ID(), '_sk_price', true) ?: 'от 6 500 ₽';
        ?>
          <article class="service-card">
            <div class="service-img">
              <?php if (has_post_thumbnail()) : the_post_thumbnail('studiokiss-card'); else : ?>
                <img src="<?php echo studiokiss_img('service-portrait.svg'); ?>" alt="<?php the_title_attribute(); ?>" />
              <?php endif; ?>
            </div>
            <div class="service-body">
              <h3><?php the_title(); ?></h3>
              <div class="service-price"><?php echo esc_html($price); ?></div>
              <a class="btn btn-outline sm" href="<?php the_permalink(); ?>">Подробнее</a>
            </div>
          </article>
        <?php endwhile; wp_reset_postdata(); ?>
      <?php else : ?>
        <?php foreach ($default_services as $srv) : ?>
          <article class="service-card">
            <div class="service-img">
              <img src="<?php echo studiokiss_img($srv['img']); ?>" alt="<?php echo esc_attr($srv['title']); ?>" />
            </div>
            <div class="service-body">
              <h3><?php echo esc_html($srv['title']); ?></h3>
              <div class="service-price"><?php echo esc_html($srv['price']); ?></div>
              <a class="btn btn-outline sm" href="<?php echo esc_url(home_url('/nashi-uslugi/')); ?>">Подробнее</a>
            </div>
          </article>
        <?php endforeach; ?>
      <?php endif; ?>
    </div>
  </div>
</section>

<!-- 4. ИНТЕРЬЕРНЫЕ СТУДИИ — АНИМИРОВАННЫЙ БАННЕР -->
<section class="studios-banner-section">
  <div class="container">
    <div class="section-head">
      <div>
        <span class="eyebrow dark">Локации</span>
        <h2>Интерьерные студии</h2>
      </div>
      <a href="<?php echo esc_url(home_url('/interernye-studii/')); ?>" class="btn btn-outline">Все залы →</a>
    </div>

    <div class="studio-slider" data-slider="studios">
      <div class="slides">
        <?php foreach ($default_studios as $i => $st) : ?>
          <div class="slide studio-slide <?php echo $i === 0 ? 'active' : ''; ?>" style="background-image:url('<?php echo studiokiss_img($st['img']); ?>')">
            <div class="studio-caption">
              <div class="studio-price-pill"><?php echo esc_html($st['price']); ?></div>
              <h3><?php echo esc_html($st['title']); ?></h3>
              <p><?php echo esc_html($st['desc']); ?></p>
              <a href="#order-event" class="btn btn-primary sm">Забронировать зал</a>
            </div>
          </div>
        <?php endforeach; ?>
      </div>
      <button class="slider-arrow prev" aria-label="Предыдущая студия">‹</button>
      <button class="slider-arrow next" aria-label="Следующая студия">›</button>
      <div class="slider-dots"></div>
    </div>
  </div>
</section>

<!-- 5. ЗАКАЗАТЬ МЕРОПРИЯТИЕ (ФОРМА) -->
<section class="section order-section" id="order-event">
  <div class="container order-grid">
    <div class="order-info">
      <span class="eyebrow">Бронирование</span>
      <h2>Заказать мероприятие</h2>
      <p>Оставьте заявку на фотосессию, свадьбу, корпоратив или аренду интерьерного зала. Наш менеджер свяжется с вами в течение 15 минут.</p>
      <ul class="benefits">
        <li>✓ Гибкий график съёмок с 08:00 до 23:00</li>
        <li>✓ Бесплатная консультация по свету и образам</li>
        <li>✓ Профессиональная техника Profoto и Canon R5</li>
      </ul>
    </div>

    <form class="order-form" method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
      <input type="hidden" name="action" value="studiokiss_order" />
      <?php wp_nonce_field('sk_order_action', 'sk_order_nonce'); ?>

      <?php if ($order_status === 'ok') : ?>
        <div class="alert-success">Спасибо! Ваша заявка успешно отправлена. Мы скоро свяжемся с вами.</div>
      <?php elseif ($order_status === 'missing' || $order_status === 'error') : ?>
        <div class="alert-error">Пожалуйста, корректно заполните все обязательные поля формы.</div>
      <?php endif; ?>

      <div class="form-group">
        <label for="f-event">Мероприятие *</label>
        <select id="f-event" name="event_type" required>
          <option value="">Выберите тип мероприятия</option>
          <option value="Индивидуальная фотосессия">Индивидуальная фотосессия</option>
          <option value="Свадебная / Love Story съёмка">Свадебная / Love Story съёмка</option>
          <option value="Семейная фотосессия">Семейная фотосессия</option>
          <option value="Коммерческая / бренд-съёмка">Коммерческая / бренд-съёмка</option>
          <option value="Аренда интерьерного зала">Аренда интерьерного зала</option>
          <option value="Праздник / корпоративное событие">Праздник / корпоративное событие</option>
        </select>
      </div>
      <div class="form-group">
        <label for="f-fio">ФИО *</label>
        <input id="f-fio" type="text" name="full_name" required placeholder="Иванова Анна Сергеевна" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="f-phone">Телефон *</label>
          <input id="f-phone" type="tel" name="phone" required placeholder="+7 (999) 123-45-67" />
        </div>
        <div class="form-group">
          <label for="f-email">Электронная почта *</label>
          <input id="f-email" type="email" name="email" required placeholder="anna@example.ru" />
        </div>
      </div>
      <div class="form-group">
        <label for="f-date">Предполагаемая дата *</label>
        <input id="f-date" type="date" name="event_date" required />
      </div>
      <button type="submit" class="btn btn-primary btn-block">Отправить</button>
    </form>
  </div>
</section>

<?php get_footer(); ?>
