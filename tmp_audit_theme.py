import re

css_path = r'c:\Users\Gokul\Documents\project pbl\style.css'

with open(css_path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

new_lines = []
in_enterprise_zone = False

for line in lines:
    if "/* AUDIT LOGS VIEW */" in line or "enterprise-top-nav" in line:
        in_enterprise_zone = True

    if in_enterprise_zone:
        # Stop zone if another unrelated block comes, but this is at the end of the file.
        
        # Careful replaces for colors and borders:
        line = re.sub(r'background:\s*#0f1015;', r'background: var(--bg-card);', line)
        line = re.sub(r'border-bottom:\s*1px solid #1f1e29;', r'border-bottom: 1px solid var(--border);', line)
        
        line = re.sub(r'background:\s*#15141b;', r'background: var(--bg-main);', line)
        line = re.sub(r'border:\s*1px solid #2d2b3b;', r'border: 1px solid var(--border);', line)
        line = re.sub(r'border:\s*1px solid #1f1e29;', r'border: 1px solid var(--border);', line)
        line = re.sub(r'border-bottom:\s*1px solid #1f1e29;', r'border-bottom: 1px solid var(--border-subtle);', line)
        
        # Don't replace pure white except for specific properties that had it. 
        # color: white; is usually text-main in these blocks.
        if "color: white;" in line and not ("unread-dot" in line or "user-avatar" in line or ".icon-purple" in line or "badge" in line or ".btn-refresh" in line):
             line = line.replace('color: white;', 'color: var(--text-main);')
             
        line = re.sub(r'color:\s*#e2e8f0;', r'color: var(--text-main);', line)
        line = re.sub(r'color:\s*#64748b;', r'color: var(--text-muted);', line)
        line = re.sub(r'color:\s*#94a3b8;', r'color: var(--text-light);', line)
        line = re.sub(r'color:\s*rgba\(255,255,255,0\.7\);', r'color: var(--text-muted);', line)
        
        line = re.sub(r'background:\s*#1e1d27;', r'background: var(--bg-main);', line)
        line = re.sub(r'border:\s*2px solid #0f1015;', r'border: 2px solid var(--bg-card);', line)

    new_lines.append(line)

with open(css_path, 'w', encoding='utf-8') as f:
    f.writelines(new_lines)

print("CSS Fixed using RegEx on lines")
