# Лыткарино Гонки
Браузерная игра: езда по Лыткарино из салона авто. Данные © OpenStreetMap contributors (ODbL), Imagery © Esri.

## BMW X5

Для осмотра остановитесь и включите внешнюю камеру кнопкой с фотоаппаратом или клавишей **V**. Проведите пальцем по свободной части экрана или потяните мышью. По горизонтали камера обходит машину, по вертикали меняет высоту. При начале движения камера плавно возвращается за автомобиль.

| Дневные ходовые огни | Габариты ночью в дождь |
| --- | --- |
| ![BMW X5 днём на Пионерской](shots/x5-day.jpg) | ![Задние фонари и отражения в дождь](shots/x5-night.jpg) |

Для бликов на синем металлике, стёклах и хроме игра совмещает панораму Пионерской из [tex/x5-street.jpg](tex/x5-street.jpg) с картой ближайших объектов и освещением улиц. Мелкие детали в отражениях приблизительные. Панорама снята в самой игре и загружается один раз.

## Погода и зимнее вождение

Откройте меню с ползунками и выберите «Погода» или нажмите **Y**. Клавиша **T** переключает день, закат и ночь. Для старта зимой добавьте к адресу игры `?snow` или `?iceRoad`.

| Снег днём | Гололёд ночью |
| --- | --- |
| ![Следы от колёс на снегу](shots/mobile-snow.jpg) | ![Лёд в свете фар](shots/mobile-ice.jpg) |

В режиме «Снег» снежинки летят с ветром, подсвечиваются фарами и налипают на стекло. Вдоль бордюров появляются сугробы. При гололёде они оседают. Сугробы представляют собой элементы оформления и не влияют на торможение. В меню «Графика» можно изменить «Плотность осадков» и отключить «Капли и снег на стекле».

В ливень крупные капли стекают вниз, на скорости их поднимает потоком воздуха. Дворники смахивают капли и мокрый снег в пределах хода щёток. Переключайте режимы клавишей **I** или через пункт «Дворники» в быстром меню.

На снегу колёса оставляют следы, а снежная каша увеличивает сопротивление движению. На гололёде скользкие участки видны по блеску дороги. Игра рассчитывает сцепление под каждым колесом и усредняет его отдельно для передней и задней оси. Зимой над спидометром появляется тип покрытия. Когда вмешивается электроника, на его месте появляется ABS, TC или DSC.

В контрольном заезде с 60 км/ч при включённой ABS получились такие дистанции до остановки.

| Ясно | Дождь | Ливень | Снег | Гололёд |
| --- | --- | --- | --- | --- |
| 14,4 м | 17,6 м | 19,1 м | 31,6 м | 58,6 м |

Это результаты игровой модели на одном участке без времени реакции водителя. На других участках сцепление зимой меняется. Повторить замер можно командой `node --test tests/weather.test.cjs`.

## Управляемость

На высокой скорости руль становится менее чувствительным около центра и быстрее возвращается при отпускании. Передняя и задняя оси отдельно рассчитывают боковое сцепление с учётом разгона, торможения и переноса нагрузки. При включённой DSC машина гасит остаточное вращение после манёвра. На мокрой дороге запас сцепления меньше. Это игровая модель без калибровки по телеметрии реального X5.

В тестах машине задают начальную скорость 100, 115 или 130 км/ч, поворачивают руль до упора на 1,5 секунды и отпускают. Проверяется снос, вращение кузова через полсекунды и повторяемость манёвра при 30, 60 и 120 обновлениях в секунду.

## Городской трафик

Кнопка с ползунками открывает меню. Нажмите «Трафик», чтобы переключить плотность. На телефоне при обычной нагрузке рядом с игроком ездит до 5 машин в режиме «Мало», до 9 в режиме «Обычно» и до 13 в режиме «Много». «Выкл» убирает движущиеся машины. Выбор сохраняется на устройстве.

Водители держатся правой полосы, учитывают односторонние улицы, светофоры и дистанцию. При падении частоты кадров игра в первую очередь убирает дальние машины. Транспорт использует четыре модели с парковок. Каждая камера отбирает для отрисовки только попадающие в кадр машины, сохраняя физику за пределами обзора.

## Дороги и дворы

Асфальт, бордюры, тротуары и ограждения учитывают ширину всех примыкающих проездов. Подвеска реагирует на пересечение бордюра колесом. При движении по асфальту касание краем шины не отнимает скорость. Для проверки пустой дороги можно добавить к адресу `?notraffic`.

В [footprints.js](footprints.js) хранятся поправки к контурам домов для проезда через дворы. Они применяются и к видимым стенам, и к границам столкновений. При замене карты пересоберите их из корня проекта командой `python3 tools/clear_footprints.py` с GEOS 3.10 или новее. Для игры GEOS не требуется.

## Запуск и мобильная графика

Для локального запуска из корня проекта выполните `python3 -m http.server 8000` и откройте [игру](http://localhost:8000/). Сборка не нужна. Three.js r149 загружается из [lib](lib/three.r149.min.js) под [лицензией MIT](lib/three.LICENSE).

Для телефона оставьте в меню «Графика» низкий пресет и включите «Автонастройка под 60 FPS». При пропусках кадров игра уменьшает разрешение сцены, дальность детальных деревьев, плотность травы и частоту обновления зеркал. Интерфейс остаётся чётким. После нескольких секунд стабильной работы детализация постепенно возвращается.

В меню «Графика» можно менять дальность прорисовки. При значении 1 на телефоне туман полностью закрывает горизонт примерно в 235 м, под дождём дистанция плавно сокращается. При высокой нагрузке автоматика ещё немного приближает границу. Базовая карта и физика остаются в памяти. Вокруг машины подготавливаются соседние участки, а для каждого вида, включая зеркала, игра отдельно отбирает видимую растительность.

Для дальних деревьев освещение и тени заранее запечены в [атлас](tex/trees-street.webp). Его можно пересобрать из корня проекта в Blender 4.3 командой `blender -b -t 4 --python tools_ph_trees/street_atlas.py`. Если загрузка атласа не удалась, игра создаёт его в браузере.

Кузов, стёкла и мокрый асфальт используют общую карту ближайших зданий, деревьев и фонарей. Опция «Детальные отражения в дождь» добавляет зеркальную камеру для мокрой дороги и льда. На телефоне длинная сторона отражения ограничена 416 пикселями. При высокой нагрузке игра возвращается к упрощённым отражениям.

Кнопка с ползунками открывает быстрое меню. «Счётчик FPS» показывает частоту кадров и текущий масштаб авторегулировки. Для проверки на устройстве можно открыть игру с параметром `?fps`, проехать один маршрут из салона и с внешней камерой, затем повторить его ночью в дождь. На результат влияют графический процессор, нагрев и ограничения частоты экрана. Режим `?perf` дополнительно показывает длительность этапов кадра и нагрузку на рендер.

| Из салона | Днём | На закате | Ночью в дождь |
| --- | --- | --- | --- |
| ![Вид водителя](shots/mobile-driver.jpg) | ![Пионерская улица](shots/mobile-drive.jpg) | ![Закат](shots/mobile-sunset.jpg) | ![Ночная поездка](shots/mobile-drive-rain.jpg) |

Деревья и кусты учитывают ширину дороги, запас для корней и размах веток. Для травы вдоль асфальта и тротуаров зарезервировано место на изгиб от ветра. Окна на жилых фасадах размечены по фотографиям. Ночные виды можно посмотреть на скриншотах [Пионерской](shots/pionerskaya-night.jpg) и [Коммунистической](shots/kommunisticheskaya-night.jpg).

Тесты трафика, пересечений дорог и зданий, управляемости, видимости, авторегулировки, освещения, дорожных знаков, растительности, фасадов, камеры, подвески, светотехники и анимации рук запускаются командой `node --test tests/*.test.cjs` без установки пакетов.

## Credits (assets)

- [Zhiguli Soviet Cars](https://sketchfab.com/3d-models/zhiguli-soviet-cars-7c3f4bee5d37401d853d2206dc7859fc) by [spacelynxcanfly](https://sketchfab.com/spacelynxcanfly), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Shared by moving traffic and parked cars. [Conversion notes and attribution](models/zhiguli_LICENSE.txt).

- BMW X5 — [2024 Bmw X5 xDrive40i](https://sketchfab.com/3d-models/2024-bmw-x5-xdrive40i-b453ba441ff04f9290955d09c3d46b9f) by [Ddiaz Design](https://sketchfab.com/ddiaz-design), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Model adaptations include panel normals, paint, cabin finishes, lights, fictional plates and wheel animation. The adapted model and its depictions above share that licence. [Original attribution](models/x5_LICENSE.txt).
- Combat/footstep/whoosh/impact sounds: synthesized in-browser (WebAudio), no samples. Punch_Jab/Punch_Cross/Hit_Head: Quaternius Universal Animation Library (CC0).
- Road/parking asphalt: **asphalt_02** by Poly Haven (https://polyhaven.com/a/asphalt_02), CC0 1.0 — downscaled webp, packed AO/roughness/height (tex/asph).
- Ground (CC0, Poly Haven): clean_pebbles, brown_mud_leaves_01, forest_ground_06, concrete_pavement (tex/gnd2).
- Trees (CC0, Poly Haven): island_tree_01/02/03, tree_small_02, fir_tree_01 — decimated trunks + leaf-cluster cards rendered from the real foliage, far LOD = Blender Cycles impostors with runtime fallback (tools_ph_trees/). Bushes: wild_rooibos_bush (CC0). Grass: grass_medium_02, grass_bermuda_01 (CC0).
- Cabin (CC0, Poly Haven): fabric_leather_02, velour_velvet, coated_pine (tex/cab).

- Pedestrians: user's PSX character packs; animations: Quaternius Universal Animation Library (CC0), retargeted in Blender.
- Ambulance: **"ГАЗ-3221 Скорая помощь / GAZ-3221 Ambulance R.2"** by Yo.Ri (@grox777), https://sketchfab.com/3d-models/3221-gaz-3221-ambulance-r2-f3daf79ea4e843c8a159e8ead7af6e74 — licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Modified: scaled to 5.5 m, doors cut out of the body mesh at load time onto hinge pivots, added lightbar/head/tail light overlays (models/ambulance.glb).
- Body bag: **"Dead body in a plastic bag"** by returnhappiness, https://sketchfab.com/3d-models/dead-body-in-a-plastic-bag-714c623018e94d9aa1cc4fdd5f3bb261 — CC BY 4.0 (models/bodybag.glb, scaled).
- Gurney: **"PS1 Horror Hospital Gurney"** by Jan_Strydom, https://sketchfab.com/3d-models/ps1-horror-hospital-gurney-7fce61ac484343959e25208bc75c08ff — CC BY 4.0 (models/gurney.glb; wheels re-pivoted at load time to spin).
- Paramedic voice lines: Piper TTS (ru_RU dmitri / ruslan / denis voices).

### NPC vehicles (vehicles_npc.js, test page npcveh.html — not wired into traffic yet)
- `models/npc_uaz.glb` — "UAZ Patriot" by tiunov.se, CC BY 4.0 (Sketchfab). Police (ДПС livery, lightbar added in code).
- `models/npc_paz.glb` — "PAZ bus" by Yo.Ri (@grox777), CC BY 4.0 (Sketchfab). OMON/Rosgvardia bus, tinted windows.
- `models/npc_priora.glb` — "Lada Priora VAZ-2170" by Okopchi, CC BY 4.0 (Sketchfab). Civilian traffic.
Models were rescaled, re-oriented, textures resized to WebP and meshopt-compressed (`tools_npcveh.mjs`).
