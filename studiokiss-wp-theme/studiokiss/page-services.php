<?php
/* Template Name: Наши услуги */
get_header();

$active_cat = sanitize_text_field($_GET['cat'] ?? 'Все');
$paged      = max(1, intval($_GET['pg'] ?? 1));
$per_page   = 4;

$all_services = studiokiss_default_services();
$cats = array('Все');
foreach ($all_services as $s) {
    if (!in_array($s['category'], $cats, true)) {
        $cats[] = $s['category'];
    }
}

$filtered = array_values(array_filter($all_services, function ($s) use ($active_cat) {
    return $active_cat === 'Все' || $s['category'] === $active_cat;
}));

$total_pages = max(1, (int) ceil(count($filtered) / $per_page));
$paged       = min($paged, $total_pages);
$slice       = array_slice($filtered, ($paged - 1) * $per_page, $per_page);
?>
<section class="page-hero">
  <div class="container">
    <span class="eyebrow">Каталог</span>
    <h1>Наши услуги</h1>
    <p>Выберите направление съёмки. Доступна фильтрация по категориям и пагинация.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="filter-bar">
      <?php foreach ($cats as $cat) :
          $url = add_query_arg(array('cat' => $cat, 'pg' => 1), get_permalink());
      ?>
        <a href="<?php echo esc_url($url); ?>" class="filter-pill <?php echo $active_cat === $cat ? 'active' : ''; ?>">
          <?php echo esc_html($cat); ?>
        </a>
      <?php endforeach; ?>
    </div>

    <div class="services-grid cols-2">
      <?php foreach ($slice as $srv) : ?>
        <article class="service-card horizontal">
          <div class="service-img">
            <img src="<?php echo studiokiss_img($srv['img']); ?>" alt="<?php echo esc_attr($srv['title']); ?>" />
          </div>
          <div class="service-body">
            <span class="cat-badge"><?php echo esc_html($srv['category']); ?></span>
            <h3><?php echo esc_html($srv['title']); ?></h3>
            <p><?php echo esc_html($srv['desc']); ?></p>
            <div class="service-foot">
              <span class="service-price"><?php echo esc_html($srv['price']); ?></span>
              <a class="btn btn-primary sm" href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>">Заказать</a>
            </div>
          </div>
        </article>
      <?php endforeach; ?>
    </div>

    <?php if ($total_pages > 1) : ?>
      <nav class="pagination" aria-label="Пагинация услуг">
        <?php for ($i = 1; $i <= $total_pages; $i++) :
            $purl = add_query_arg(array('cat' => $active_cat, 'pg' => $i), get_permalink());
        ?>
          <a href="<?php echo esc_url($purl); ?>" class="page-num <?php echo $i === $paged ? 'active' : ''; ?>"><?php echo $i; ?></a>
        <?php endfor; ?>
      </nav>
    <?php endif; ?>
  </div>
</section>
<?php get_footer(); ?>
