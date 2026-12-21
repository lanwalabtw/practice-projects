<?php
/* Template Name: Интерьерные студии */
get_header();
$studios = studiokiss_default_studios();
?>
<section class="page-hero"><div class="container"><span class="eyebrow">Локации</span><h1>Интерьерные студии</h1></div></section>
<section class="section">
  <div class="container services-grid cols-3">
    <?php foreach ($studios as $st) : ?>
      <article class="service-card">
        <div class="service-img"><img src="<?php echo studiokiss_img($st['img']); ?>" alt="<?php echo esc_attr($st['title']); ?>" /></div>
        <div class="service-body">
          <h3><?php echo esc_html($st['title']); ?></h3>
          <p><?php echo esc_html($st['desc']); ?></p>
          <div class="service-price"><?php echo esc_html($st['price']); ?></div>
          <a class="btn btn-primary sm" href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>">Забронировать</a>
        </div>
      </article>
    <?php endforeach; ?>
  </div>
</section>
<?php get_footer(); ?>
