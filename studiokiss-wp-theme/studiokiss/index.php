<?php get_header(); ?>
<section class="page-hero">
  <div class="container">
    <h1><?php echo is_home() ? 'Записи и новости' : get_the_title(); ?></h1>
  </div>
</section>
<section class="section">
  <div class="container prose">
    <?php if (have_posts()) : while (have_posts()) : the_post(); ?>
      <article <?php post_class('card-article'); ?>>
        <h2><a href="<?php the_permalink(); ?>"><?php the_title(); ?></a></h2>
        <div><?php the_excerpt(); ?></div>
      </article>
    <?php endwhile; the_posts_pagination(); else : ?>
      <p>Записей пока нет.</p>
    <?php endif; ?>
  </div>
</section>
<?php get_footer(); ?>
