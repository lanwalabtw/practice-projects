<?php get_header(); ?>
<section class="page-hero">
  <div class="container">
    <span class="eyebrow">Услуга StudioKiss</span>
    <h1><?php the_title(); ?></h1>
  </div>
</section>
<section class="section">
  <div class="container about-grid">
    <div class="about-photo">
      <?php if (has_post_thumbnail()) : the_post_thumbnail('studiokiss-card'); else : ?>
        <img src="<?php echo studiokiss_img('service-portrait.svg'); ?>" alt="<?php the_title_attribute(); ?>" />
      <?php endif; ?>
    </div>
    <div class="about-text">
      <div class="service-price" style="font-size:24px;margin-bottom:14px;">
        <?php echo esc_html(get_post_meta(get_the_ID(), '_sk_price', true) ?: 'от 6 500 ₽'); ?>
      </div>
      <div><?php the_content(); ?></div>
      <a href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>" class="btn btn-primary" style="margin-top:20px;">Заказать эту услугу</a>
    </div>
  </div>
</section>
<?php get_footer(); ?>
