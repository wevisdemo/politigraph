<template>
	<ul class="list-disc">
		<li>Event 'รวมร่าง' (Bill Merged Event) จะไม่สมบูรณ์ หากไม่ระบุร่างหลัก</li>
		<li>
			Event 'ลงมติ' (Bill Vote Event) จะไม่สมบูรณ์ หากไม่เชื่อมกับ Vote Event
			ยกเว้นการลงมติวาระ 2 (ทั้ง สส. และ สว.)
		</li>
		<li>Event อื่น ๆ เช่น 'ทูลเกล้าฯ' หรือ 'ประกาศเป็นกฎหมาย' จะสมบูรณ์เสมอ</li>
	</ul>
</template>
