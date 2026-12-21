<?php
/* Template Name: Галерея работ */
get_header();
$items = array(
    array('img' => 'gallery-1.svg', 'title' => 'Свадебный портрет', 'tag' => 'Свадьба'),
    array('img' => 'gallery-2.svg', 'title' => 'Editorial Fashion', 'tag' => 'Портрет'),
    array('img' => 'gallery-3.svg', 'title' => 'Семейное утро', 'tag' => 'Семья'),
    array('img' => 'service-portrait.svg', 'title' => 'Студийный образ', 'tag' => 'Портрет'),
    array('img' => 'service-wedding.svg', 'title' => 'Love Story в белом', 'tag' => 'Свадьба'),
    array('img' => 'service-commercial.svg', 'title' => 'Предметная эстетика', 'tag' => 'Бизнес'),
);
?>
<section class="page-hero"><div class="container"><span class="eyebrow">Портфолио</span><h1>Галерея работ</h1></div></section>
<section class="section">
  <div class="container services-grid cols-3">
    <?php foreach ($items as $it) : ?>
      <figure class="gallery-tile">
        <img src="<?php echo studiokiss_img($it['img']); ?>" alt="<?php echo esc_attr($it['title']); ?>" />
        <figcaption><strong><?php echo esc_html($it['title']); ?></strong><span><?php echo esc_html($it['tag']); ?></span></figcaption>
      </figure>
    <?php endforeach; ?>
  </div>
</section>
<?php get_footer(); ?>
