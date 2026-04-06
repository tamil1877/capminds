// Appointment scheduling logic
// No libraries used - plain JS only

// ----------------------------
// data store
// ----------------------------
var appointments = [];
var editingId = null;
var sidebarOpen = true;

// load saved data on start
var saved = localStorage.getItem("capminds_data");
if (saved) {
    appointments = JSON.parse(saved);
}

// ----------------------------
// calendar state
// ----------------------------
var today = new Date();
var curMonth = today.getMonth();
var curYear  = today.getFullYear();

var dayNames = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
var monthNames = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
];

// run on page load
buildCalendar();
buildTable(appointments);
refreshDataLists();


// ----------------------------
// calendar build
// ----------------------------
function buildCalendar() {
    document.getElementById("monthTitle").textContent = monthNames[curMonth] + " " + curYear;

    // build day header row
    var hdrs = document.getElementById("dayHeaders");
    hdrs.innerHTML = "";
    for (var i = 0; i < 7; i++) {
        var cell = document.createElement("div");
        cell.className = "hdr-cell" + (i === 5 ? " is-friday" : "");
        cell.textContent = dayNames[i].substring(0, 3).toUpperCase();
        hdrs.appendChild(cell);
    }

    // figure out how many days and what day the month starts
    var firstDay   = new Date(curYear, curMonth, 1).getDay();
    var totalDays  = new Date(curYear, curMonth + 1, 0).getDate();
    var prevDays   = new Date(curYear, curMonth, 0).getDate();
    var totalCells = Math.ceil((firstDay + totalDays) / 7) * 7;

    // group appts by date for quick lookup
    var apptsByDate = {};
    for (var a = 0; a < appointments.length; a++) {
        var appt = appointments[a];
        if (!apptsByDate[appt.date]) {
            apptsByDate[appt.date] = [];
        }
        apptsByDate[appt.date].push(appt);
    }

    var grid = document.getElementById("daysGrid");
    grid.innerHTML = "";

    for (var c = 0; c < totalCells; c++) {
        var day, month, year, otherMonth = false;

        if (c < firstDay) {
            // days from previous month
            day = prevDays - firstDay + c + 1;
            month = curMonth - 1;
            year = curYear;
            if (month < 0) { month = 11; year--; }
            otherMonth = true;
        } else if (c >= firstDay + totalDays) {
            // days from next month
            day = c - firstDay - totalDays + 1;
            month = curMonth + 1;
            year = curYear;
            if (month > 11) { month = 0; year++; }
            otherMonth = true;
        } else {
            day = c - firstDay + 1;
            month = curMonth;
            year = curYear;
        }

        var mm = String(month + 1).padStart(2, "0");
        var dd = String(day).padStart(2, "0");
        var dateKey = year + "-" + mm + "-" + dd;

        var isToday = (day === today.getDate() && month === today.getMonth() && year === today.getFullYear());

        var cellDiv = document.createElement("div");
        cellDiv.className = "day-cell" + (otherMonth ? " grey-day" : "") + (isToday ? " is-today" : "");

        var numDiv = document.createElement("div");
        numDiv.className = "date-num";
        numDiv.textContent = day;
        cellDiv.appendChild(numDiv);

        // add appointment tags for this date
        if (apptsByDate[dateKey]) {
            for (var k = 0; k < apptsByDate[dateKey].length; k++) {
                var ap = apptsByDate[dateKey][k];
                cellDiv.appendChild(makeChip(ap));
            }
        }

        grid.appendChild(cellDiv);
    }

    // update doctor name shown in toolbar
    if (appointments.length > 0) {
        document.getElementById("docNameLabel").textContent = appointments[0].doctor;
    }
}

function makeChip(ap) {
    var tag = document.createElement("div");
    tag.className = "appt-tag";

    // using template literal just makes this more readable
    tag.innerHTML =
        '<span class="tag-patient">&#9632; ' + escHtml(ap.patient) + '</span>' +
        '<span class="tag-info">' + escHtml(ap.doctor) + ' &bull; ' + to12hr(ap.time) + '</span>' +
        '<div class="tag-btns">' +
            '<button class="edit-tag" onclick="openEditModal(\'' + ap.id + '\')">&#9998;</button>' +
            '<button class="del-tag"  onclick="removeAppt(\'' + ap.id + '\')">&#128465;</button>' +
        '</div>';

    return tag;
}

function prevMonth() {
    curMonth--;
    if (curMonth < 0) { curMonth = 11; curYear--; }
    buildCalendar();
}

function nextMonth() {
    curMonth++;
    if (curMonth > 11) { curMonth = 0; curYear++; }
    buildCalendar();
}

function jumpToToday() {
    curMonth = today.getMonth();
    curYear  = today.getFullYear();
    buildCalendar();
}


// ----------------------------
// dashboard table
// ----------------------------
function buildTable(data) {
    var tbody = document.getElementById("apptTbody");

    if (data.length === 0) {
        tbody.innerHTML = '<tr class="empty-row"><td colspan="7">No appointments found.</td></tr>';
        return;
    }

    var rows = "";
    for (var i = 0; i < data.length; i++) {
        var r = data[i];
        rows +=
            '<tr>' +
                '<td class="p-name">'  + escHtml(r.patient)   + '</td>' +
                '<td class="d-name">'  + escHtml(r.doctor)    + '</td>' +
                '<td>'                 + escHtml(r.hospital)   + '</td>' +
                '<td>'                 + escHtml(r.specialty)  + '</td>' +
                '<td>'                 + formatDate(r.date)    + '</td>' +
                '<td>'                 + to12hr(r.time)        + '</td>' +
                '<td>' +
                    '<div class="act-btns">' +
                        '<button class="edit-btn" onclick="openEditModal(\'' + r.id + '\')">&#9998;</button>' +
                        '<button class="del-btn"  onclick="removeAppt(\'' + r.id + '\')">&#128465;</button>' +
                    '</div>' +
                '</td>' +
            '</tr>';
    }
    tbody.innerHTML = rows;
}

function filterTable() {
    var pSearch = document.getElementById("searchPatient").value.toLowerCase().trim();
    var dSearch = document.getElementById("searchDoctor").value.toLowerCase().trim();
    var fromVal = document.getElementById("fromDate").value;
    var toVal   = document.getElementById("toDate").value;

    var result = appointments.filter(function(a) {
        if (pSearch && a.patient.toLowerCase().indexOf(pSearch) === -1) return false;
        if (dSearch && a.doctor.toLowerCase().indexOf(dSearch) === -1)  return false;
        if (fromVal && a.date < fromVal) return false;
        if (toVal   && a.date > toVal)   return false;
        return true;
    });

    buildTable(result);
}


// ----------------------------
// modal open/close
// ----------------------------
function openBookingModal() {
    editingId = null;
    clearForm();
    clearErrors();
    document.getElementById("modalHeading").textContent = "Schedule Appointment";
    document.getElementById("modalBg").classList.add("show");
}

function openEditModal(id) {
    var appt = null;
    for (var i = 0; i < appointments.length; i++) {
        if (appointments[i].id === id) {
            appt = appointments[i];
            break;
        }
    }
    if (!appt) return;

    editingId = id;
    clearErrors();

    document.getElementById("inp_pname").value  = appt.patient;
    document.getElementById("inp_dname").value  = appt.doctor;
    document.getElementById("inp_hosp").value   = appt.hospital;
    document.getElementById("inp_spec").value   = appt.specialty;
    document.getElementById("inp_date").value   = appt.date;
    document.getElementById("inp_time").value   = appt.time;
    document.getElementById("inp_reason").value = appt.reason || "";

    document.getElementById("modalHeading").textContent = "Edit Appointment";
    document.getElementById("modalBg").classList.add("show");
}

function closeModal() {
    document.getElementById("modalBg").classList.remove("show");
    editingId = null;
}

// close modal if clicked outside the box
function outsideClick(e) {
    if (e.target === document.getElementById("modalBg")) {
        closeModal();
    }
}


// ----------------------------
// save logic
// ----------------------------
function handleSave() {
    clearErrors();

    var pname    = document.getElementById("inp_pname").value.trim();
    var dname    = document.getElementById("inp_dname").value.trim();
    var hospital = document.getElementById("inp_hosp").value.trim();
    var specialty= document.getElementById("inp_spec").value;
    var date     = document.getElementById("inp_date").value;
    var time     = document.getElementById("inp_time").value;
    var reason   = document.getElementById("inp_reason").value.trim();

    // validate required fields
    var ok = true;

    if (!pname) {
        showErr("pname", "Patient name is required");
        ok = false;
    }
    if (!dname) {
        showErr("dname", "Doctor name is required");
        ok = false;
    }
    if (!hospital) {
        showErr("hosp", "Hospital name is required");
        ok = false;
    }
    if (!specialty) {
        showErr("spec", "Please select a specialty");
        ok = false;
    }
    if (!date) {
        showErr("date", "Date is required");
        ok = false;
    }
    if (!time) {
        showErr("time", "Time is required");
        ok = false;
    }

    if (!ok) return;

    if (editingId) {
        // update existing
        for (var i = 0; i < appointments.length; i++) {
            if (appointments[i].id === editingId) {
                appointments[i].patient   = pname;
                appointments[i].doctor    = dname;
                appointments[i].hospital  = hospital;
                appointments[i].specialty = specialty;
                appointments[i].date      = date;
                appointments[i].time      = time;
                appointments[i].reason    = reason;
                break;
            }
        }
        showToast("Appointment updated!");
    } else {
        // new appointment
        var newAppt = {
            id:        makeId(),
            patient:   pname,
            doctor:    dname,
            hospital:  hospital,
            specialty: specialty,
            date:      date,
            time:      time,
            reason:    reason
        };
        appointments.push(newAppt);
        showToast("Appointment booked!");
    }

    saveToStorage();
    closeModal();
    buildCalendar();
    filterTable();
    refreshDataLists();
}

function removeAppt(id) {
    if (!confirm("Delete this appointment?")) return;

    appointments = appointments.filter(function(a) {
        return a.id !== id;
    });

    saveToStorage();
    buildCalendar();
    filterTable();
    showToast("Appointment deleted.");
}


// ----------------------------
// view switching
// ----------------------------
function showCalendar() {
    document.getElementById("calPage").style.display  = "block";
    document.getElementById("dashPage").style.display = "none";

    document.getElementById("menuCal").classList.add("active");
    document.getElementById("menuDash").classList.remove("active");
    document.getElementById("bNavCal").classList.add("active");
    document.getElementById("bNavDash").classList.remove("active");
}

function showDashboard() {
    document.getElementById("calPage").style.display  = "none";
    document.getElementById("dashPage").style.display = "block";

    document.getElementById("menuDash").classList.add("active");
    document.getElementById("menuCal").classList.remove("active");
    document.getElementById("bNavDash").classList.add("active");
    document.getElementById("bNavCal").classList.remove("active");

    filterTable();
}

function toggleSidebar() {
    sidebarOpen = !sidebarOpen;
    var sb  = document.getElementById("leftSidebar");
    var btn = document.getElementById("collapseBtn");

    if (sidebarOpen) {
        sb.classList.remove("sidebar-collapsed");
        btn.innerHTML = "&#171;";
    } else {
        sb.classList.add("sidebar-collapsed");
        btn.innerHTML = "&#187;";
    }
}


// ----------------------------
// helper functions
// ----------------------------

function saveToStorage() {
    localStorage.setItem("capminds_data", JSON.stringify(appointments));
}

function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escHtml(str) {
    if (!str) return "";
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function to12hr(timeStr) {
    if (!timeStr) return "";
    var parts = timeStr.split(":");
    var h = parseInt(parts[0]);
    var m = parts[1];
    var ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    return h + ":" + m + " " + ampm;
}

function formatDate(dateStr) {
    if (!dateStr) return "";
    var p = dateStr.split("-");
    return p[2] + "/" + p[1] + "/" + p[0];
}

function showErr(fieldKey, msg) {
    document.getElementById("fw_" + fieldKey).classList.add("invalid");
    document.getElementById("err_" + fieldKey).textContent = msg;
}

function clearErrors() {
    var fields = ["pname", "dname", "hosp", "spec", "date", "time"];
    for (var i = 0; i < fields.length; i++) {
        var el = document.getElementById("fw_" + fields[i]);
        if (el) el.classList.remove("invalid");
        var errEl = document.getElementById("err_" + fields[i]);
        if (errEl) errEl.textContent = "";
    }
}

function clearForm() {
    document.getElementById("inp_pname").value  = "";
    document.getElementById("inp_dname").value  = "";
    document.getElementById("inp_hosp").value   = "";
    document.getElementById("inp_spec").value   = "";
    document.getElementById("inp_date").value   = "";
    document.getElementById("inp_time").value   = "";
    document.getElementById("inp_reason").value = "";
}

function showToast(msg) {
    var t = document.getElementById("toastMsg");
    t.textContent = msg;
    t.classList.add("visible");
    setTimeout(function() {
        t.classList.remove("visible");
    }, 2500);
}

function refreshDataLists() {
    // keep autocomplete suggestions updated
    var patients = [];
    var doctors  = [];

    for (var i = 0; i < appointments.length; i++) {
        var a = appointments[i];
        if (patients.indexOf(a.patient) === -1) patients.push(a.patient);
        if (doctors.indexOf(a.doctor)   === -1) doctors.push(a.doctor);
    }

    var pList = document.getElementById("pnameList");
    pList.innerHTML = "";
    for (var p = 0; p < patients.length; p++) {
        var opt = document.createElement("option");
        opt.value = patients[p];
        pList.appendChild(opt);
    }

    var dList = document.getElementById("dnameList");
    dList.innerHTML = "";
    for (var d = 0; d < doctors.length; d++) {
        var opt2 = document.createElement("option");
        opt2.value = doctors[d];
        dList.appendChild(opt2);
    }
}