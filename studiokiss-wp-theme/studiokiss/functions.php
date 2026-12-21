<?php
/**
 * StudioKiss Theme Functions
 * Авторская тема WordPress для фотостудии «StudioKiss»
 */

if (!defined('ABSPATH')) {
    exit;
}

define('STUDIOKISS_VERSION', '1.0.0');

/**
 * Настройка возможностей темы и меню
 */
function studiokiss_setup() {
    add_theme_support('title-tag');
    add_theme_support('post-thumbnails');
    add_theme_support('html5', array('search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script'));
    add_theme_support('custom-logo', array(
        'height'      => 60,
        'width'       => 220,
        'flex-height' => true,
        'flex-width'  => true,
    ));

    register_nav_menus(array(
        'primary'   => 'Главное меню (шапка)',
        'quick'     => 'Блок меню на главной (О нас / Услуги / Контакты)',
        'footer'    => 'Меню в футере',
    ));

    add_image_size('studiokiss-card', 800, 600, true);
    add_image_size('studiokiss-banner', 1440, 760, true);
}
add_action('after_setup_theme', 'studiokiss_setup');

/**
 * Подключение стилей и скриптов
 */
function studiokiss_enqueue_assets() {
    wp_enqueue_style(
        'studiokiss-main',
        get_template_directory_uri() . '/assets/css/main.css',
        array(),
        STUDIOKISS_VERSION
    );
    wp_enqueue_script(
        'studiokiss-main',
        get_template_directory_uri() . '/assets/js/main.js',
        array(),
        STUDIOKISS_VERSION,
        true
    );
}
add_action('wp_enqueue_scripts', 'studiokiss_enqueue_assets');

/**
 * Регистрация пользовательских типов записей: Услуги, Студии, Галерея, Заявки
 */
function studiokiss_register_post_types() {
    // 1. Услуги
    register_post_type('sk_service', array(
        'labels' => array(
            'name'          => 'Наши услуги',
            'singular_name' => 'Услуга',
            'add_new_item'  => 'Добавить услугу',
            'edit_item'     => 'Редактировать услугу',
        ),
        'public'       => true,
        'has_archive'  => false,
        'menu_icon'    => 'dashicons-camera',
        'supports'     => array('title', 'editor', 'excerpt', 'thumbnail'),
        'rewrite'      => array('slug' => 'service'),
        'show_in_rest' => true,
    ));

    register_taxonomy('service_category', array('sk_service'), array(
        'labels' => array(
            'name'          => 'Категории услуг',
            'singular_name' => 'Категория услуги',
        ),
        'hierarchical' => true,
        'public'       => true,
        'rewrite'      => array('slug' => 'service-category'),
        'show_in_rest' => true,
    ));

    // 2. Интерьерные студии
    register_post_type('sk_studio', array(
        'labels' => array(
            'name'          => 'Интерьерные студии',
            'singular_name' => 'Студия',
            'add_new_item'  => 'Добавить студию',
        ),
        'public'       => true,
        'menu_icon'    => 'dashicons-admin-home',
        'supports'     => array('title', 'editor', 'excerpt', 'thumbnail'),
        'show_in_rest' => true,
    ));

    // 3. Галерея работ
    register_post_type('sk_gallery', array(
        'labels' => array(
            'name'          => 'Галерея работ',
            'singular_name' => 'Фоторабота',
            'add_new_item'  => 'Добавить работу',
        ),
        'public'       => true,
        'menu_icon'    => 'dashicons-format-gallery',
        'supports'     => array('title', 'excerpt', 'thumbnail'),
        'show_in_rest' => true,
    ));

    // 4. Заявки на мероприятия
    register_post_type('sk_order', array(
        'labels' => array(
            'name'          => 'Заявки на мероприятия',
            'singular_name' => 'Заявка',
        ),
        'public'          => false,
        'show_ui'         => true,
        'menu_icon'       => 'dashicons-calendar-alt',
        'supports'        => array('title', 'editor'),
        'capability_type' => 'post',
    ));
}
add_action('init', 'studiokiss_register_post_types');

/**
 * Метаполе «Стоимость» для услуг и студий
 */
function studiokiss_add_meta_boxes() {
    add_meta_box('sk_price_box', 'Стоимость (₽)', 'studiokiss_price_box_html', array('sk_service', 'sk_studio'), 'side', 'high');
}
add_action('add_meta_boxes', 'studiokiss_add_meta_boxes');

function studiokiss_price_box_html($post) {
    wp_nonce_field('sk_price_save', 'sk_price_nonce');
    $val = get_post_meta($post->ID, '_sk_price', true);
    echo '<input type="text" name="sk_price" value="' . esc_attr($val) . '" placeholder="Например: 6 500 ₽" style="width:100%;" />';
}

function studiokiss_save_price_meta($post_id) {
    if (!isset($_POST['sk_price_nonce']) || !wp_verify_nonce($_POST['sk_price_nonce'], 'sk_price_save')) {
        return;
    }
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) {
        return;
    }
    if (!current_user_can('edit_post', $post_id)) {
        return;
    }
    if (isset($_POST['sk_price'])) {
        update_post_meta($post_id, '_sk_price', sanitize_text_field($_POST['sk_price']));
    }
}
add_action('save_post', 'studiokiss_save_price_meta');

/**
 * Обработчик формы «Заказать мероприятие»
 */
function studiokiss_handle_event_order() {
    if (!isset($_POST['sk_order_nonce']) || !wp_verify_nonce($_POST['sk_order_nonce'], 'sk_order_action')) {
        wp_safe_redirect(add_query_arg('order_status', 'error', wp_get_referer() ?: home_url('/')));
        exit;
    }

    $event = sanitize_text_field($_POST['event_type'] ?? '');
    $fio   = sanitize_text_field($_POST['full_name'] ?? '');
    $phone = sanitize_text_field($_POST['phone'] ?? '');
    $email = sanitize_email($_POST['email'] ?? '');
    $date  = sanitize_text_field($_POST['event_date'] ?? '');

    if (!$event || !$fio || !$phone || !$email || !$date) {
        wp_safe_redirect(add_query_arg('order_status', 'missing', wp_get_referer() ?: home_url('/')));
        exit;
    }

    $content = sprintf(
        "Мероприятие: %s\nФИО: %s\nТелефон: %s\nEmail: %s\nПредполагаемая дата: %s",
        $event, $fio, $phone, $email, $date
    );

    wp_insert_post(array(
        'post_type'    => 'sk_order',
        'post_status'  => 'private',
        'post_title'   => sprintf('%s — %s (%s)', $event, $fio, $date),
        'post_content' => $content,
    ));

    // Отправка уведомления администратору
    $admin_email = get_option('admin_email');
    if ($admin_email) {
        @wp_mail($admin_email, 'Новая заявка StudioKiss: ' . $event, $content);
    }

    $redirect = wp_get_referer() ?: home_url('/');
    wp_safe_redirect(add_query_arg('order_status', 'ok', remove_query_arg('order_status', $redirect)) . '#order-event');
    exit;
}
add_action('admin_post_nopriv_studiokiss_order', 'studiokiss_handle_event_order');
add_action('admin_post_studiokiss_order', 'studiokiss_handle_event_order');

/**
 * Автоматическое создание страниц карты сайта при активации темы
 */
function studiokiss_create_default_pages() {
    $pages = array(
        'o-nas'                => array('title' => 'О нас', 'template' => 'page-about.php'),
        'galereya-rabot'       => array('title' => 'Галерея работ', 'template' => 'page-gallery.php'),
        'zakazat-meropriyatie' => array('title' => 'Заказать мероприятие', 'template' => 'page-order.php'),
        'nashi-uslugi'         => array('title' => 'Наши услуги', 'template' => 'page-services.php'),
        'interernye-studii'    => array('title' => 'Интерьерные студии', 'template' => 'page-studios.php'),
        'kontakty'             => array('title' => 'Контакты', 'template' => 'page-contacts.php'),
    );

    foreach ($pages as $slug => $info) {
        if (!get_page_by_path($slug)) {
            $page_id = wp_insert_post(array(
                'post_title'   => $info['title'],
                'post_name'    => $slug,
                'post_status'  => 'publish',
                'post_type'    => 'page',
                'post_content' => '',
            ));
            if ($page_id && !is_wp_error($page_id)) {
                update_post_meta($page_id, '_wp_page_template', $info['template']);
            }
        }
    }
    flush_rewrite_rules();
}
add_action('after_switch_theme', 'studiokiss_create_default_pages');

/**
 * Вспомогательный путь к встроенным иллюстрациям темы
 */
function studiokiss_img($filename) {
    return esc_url(get_template_directory_uri() . '/assets/img/' . ltrim($filename, '/'));
}

/**
 * Демо-данные для отображения сайта сразу после активации темы
 */
function studiokiss_default_services() {
    return array(
        array('title' => 'Портретная фотосессия', 'category' => 'Портрет', 'price' => '6 500 ₽', 'img' => 'service-portrait.svg', 'desc' => 'Индивидуальная съёмка в одном из залов с постановкой света, помощью стилиста и ретушью 15 лучших кадров.'),
        array('title' => 'Свадебная Love Story', 'category' => 'Свадьба', 'price' => '14 900 ₽', 'img' => 'service-wedding.svg', 'desc' => 'Романтическая съёмка пары в классическом или светлом зале Loft. Включён декор цветами и 40 кадров в авторской обработке.'),
        array('title' => 'Коммерческая съёмка бренда', 'category' => 'Бизнес', 'price' => '11 500 ₽', 'img' => 'service-commercial.svg', 'desc' => 'Предметная и имиджевая фотосъёмка товаров, косметики, украшений и лукбуков для маркетплейсов и соцсетей.'),
        array('title' => 'Семейная фотоистория', 'category' => 'Семья', 'price' => '8 900 ₽', 'img' => 'gallery-3.svg', 'desc' => 'Тёплая уютная съёмка для всей семьи в светлых интерьерных декорациях. Помощь с позами и комфортный график для детей.'),
        array('title' => 'Fashion & Lookbook', 'category' => 'Портрет', 'price' => '16 000 ₽', 'img' => 'gallery-2.svg', 'desc' => 'Журнальная съёмка для дизайнеров одежды и моделей с профессиональным импульсным светом и визажистом.'),
        array('title' => 'Репортаж мероприятия', 'category' => 'События', 'price' => '12 000 ₽', 'img' => 'gallery-1.svg', 'desc' => 'Фотосопровождение презентаций, дней рождений, свадебных церемоний и корпоративных вечеров.'),
        array('title' => 'Бизнес-портрет руководителя', 'category' => 'Бизнес', 'price' => '7 200 ₽', 'img' => 'about-studio.svg', 'desc' => 'Статусные кадры для резюме, пресс-релизов, деловых журналов и корпоративного сайта.'),
        array('title' => 'Фотосессия беременности', 'category' => 'Семья', 'price' => '9 500 ₽', 'img' => 'studio-classic.svg', 'desc' => 'Нежная и деликатная съёмка в мягких пастельных оттенках с использованием шёлковых тканей.'),
    );
}

function studiokiss_default_studios() {
    return array(
        array('title' => 'Зал «Loft Sunlight»', 'price' => '2 900 ₽ / час', 'img' => 'studio-loft.svg', 'desc' => '90 м², панорамные арочные окна, белая циклорама, дубовый паркет и воздушная мебель bouclé.'),
        array('title' => 'Зал «Parisian Classic»', 'price' => '3 400 ₽ / час', 'img' => 'studio-classic.svg', 'desc' => '80 м², французская лепнина, мраморный камин, бархатный диван цвета пудры и хрустальная люстра.'),
        array('title' => 'Зал «Neon Pulse»', 'price' => '3 100 ₽ / час', 'img' => 'studio-neon.svg', 'desc' => '65 м², глубокий графитовый фон, RGB-трубки, дым-машина и глянцевый пол для клипов и fashion.'),
    );
}
