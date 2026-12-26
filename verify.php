<?php
// Run inside an isolated WordPress Playground. Test post data only.
define('WP_DISABLE_FATAL_ERROR_HANDLER', true);
register_shutdown_function(static function () {
    $err = error_get_last();
    if ($err !== null && $err['type'] === E_ERROR) { echo "Test error on line " . $err['line'] . ": " . $err['message']; }
});
require_once '/wordpress/wp-load.php';
function verify_copy($value, $name) {
    if (!$value) {
        file_put_contents('/results/failed.txt',$name);
        throw new RuntimeException("Failed: $name");
    }
}
$input = trim(file_get_contents('/results/example.html'));
$expected = json_decode(file_get_contents('/results/targets.json'), true);
verify_copy(is_array($expected) && count($expected) === 2, 'two expected destinations');
function extract_targets($html) {
    $tags = new WP_HTML_Tag_Processor($html);
    $targets = [];
    while ($tags->next_tag()) {
        if (!in_array($tags->get_tag(), ['P', 'A'], true)) return null;
        if ($tags->get_tag() === 'A') {
            if ($tags->get_attribute('target') !== null) return null;
            $targets[] = $tags->get_attribute('href');
        }
    }
    return $targets;
}
verify_copy(extract_targets(str_replace($expected[1], '#', $input)) !== $expected, 'changed telephone detected');
verify_copy(extract_targets(str_replace($expected[0], '', $input)) !== $expected, 'missing URL detected');
verify_copy(extract_targets($input . $input) !== $expected, 'duplicate detected');
verify_copy(extract_targets(str_replace('<a ', '<a target="_blank" ', $input)) !== $expected, 'new tab detected');
verify_copy(extract_targets($input . '<script></script>') !== $expected, 'unexpected element detected');
verify_copy(wp_kses_post($input) === $input, 'WordPress allows this paragraph unchanged');
foreach (['html', 'paragraph'] as $block) {
    $markup = "<!-- wp:$block -->\n" . $input . "\n<!-- /wp:$block -->";
    $parsed = parse_blocks($markup);
    verify_copy(count($parsed) === 1 && $parsed[0]['blockName'] === "core/$block", 'block parsed');
    verify_copy(serialize_blocks($parsed) === $markup, 'round trip');
    $id = wp_insert_post([
        'post_type' => 'page',
        'post_title' => 'Quote request',
        'post_status' => 'draft',
        'post_content' => wp_slash($markup),
    ], true);
    verify_copy(!is_wp_error($id) && $id, 'draft saved');
    $stored = get_post_field('post_content', $id, 'raw');
    verify_copy($stored === $markup, 'draft reopened unchanged');
    $out = apply_filters('the_content', $stored);
    verify_copy(extract_targets($out) === $expected, 'URL and telephone preserved in order');
    $plain = html_entity_decode(wp_strip_all_tags($out), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    verify_copy(trim($plain) === wp_strip_all_tags($input), 'link names and visible text preserved');
    file_put_contents('/results/' . $block . '.html', $out);
}
file_put_contents('/results/passed.json', wp_json_encode([
    'wordpress' => get_bloginfo('version'),
    'php' => PHP_VERSION,
    'sha256' => hash('sha256', $input),
    'cases' => ['core/html', 'core/paragraph'],
]));
