
UPDATE public.modes SET description = 'তোমার বন্ধুর মতো AI — যেকোনো প্রশ্ন করো, সাহায্য নাও।', placeholder = 'কিছু জিজ্ঞেস করো MHN GPT-কে…' WHERE name = 'Normal Chat';
UPDATE public.modes SET description = 'কোড লিখি, ডিবাগ করি, আর সব ভাষায় explain করি।', placeholder = 'তোমার কোড বা problem paste করো…' WHERE name = 'Code Writer';
UPDATE public.modes SET description = 'যেকোনো বিষয় সহজভাবে বুঝিয়ে দেবো — পরীক্ষার প্রস্তুতিতে পাশে আছি।', placeholder = 'কোন topic বুঝতে চাও?…' WHERE name = 'Study Helper';
UPDATE public.modes SET description = 'একদম বন্ধুর মতো — মজা, আড্ডা, হালকা মুডে গল্প।', placeholder = 'কী খবর? কী চলছে?…' WHERE name = 'Friendly Mode';
UPDATE public.modes SET description = 'হতাশ লাগছে? চলো, একসাথে নতুন উদ্যমে এগিয়ে যাই।', placeholder = 'মন খুলে বলো, আমি শুনছি…' WHERE name = 'Motivate Mode';
UPDATE public.modes SET description = 'Formal, precise, business-ready উত্তর — কাজের জন্য তৈরি।', placeholder = 'Type your professional query…' WHERE name = 'Professional Mode';
